# Fila do Claude Code — 07/12/2026 · as contabilidades dos grupos 1 e 2 no jeito da empresa do teste: a leitura, os pontos a ajustar e os arquivos pra importar, empresa por empresa · branch `fila-07-12-contabilidades`

> **Para o Code do PC do escritório.** **Leia este arquivo inteiro antes de começar**, junto com as três filas do teste
> do fechamento e os `-DUVIDAS.md` delas: `docs/FILA-CODE-2026-11-17-TESTE.md`, `docs/FILA-CODE-2026-11-17-TESTE-ACERTOS.md`
> e `docs/FILA-CODE-2026-11-24-TESTE-FINAL.md`. **Esta fila faz, pra cada empresa dos grupos 1 e 2, o que aquelas três
> fizeram numa só**, com os scripts delas como base (`ponte/rascunhos/teste_fechamento.py`, `teste_acertos.py` e
> `teste_final.py`).
> Faça os itens **inteiros, sem parar pra perguntar**: nenhum item precisa do Samuel na frente do PC. Na dúvida, a
> opção que **muda menos**, anotada em `docs/FILA-CODE-2026-12-07-CONTABILIDADES-DUVIDAS.md`. É longa e **pode ocupar
> mais de um plantão**: pare sempre entre uma empresa e outra (nunca uma empresa pela metade), anote no registro onde
> parou, faça o commit e o `git push origin fila-07-12-contabilidades`, e siga no plantão seguinte. **Nunca** push em
> `main` nem merge pra ela. **Esta fila não muda a ponte, não instala nada, não grava nada no Domínio e não importa
> nada**: ela deixa no PC, empresa por empresa, a leitura, os pontos a ajustar e os arquivos que a Adaini confere e
> importa.

## O que é
- O teste do fechamento ficou pronto em 26/11, numa empresa só (a das filas de 17 e 24/11; o código dela está em
  `C:\ponte-dominio\fechamento\teste\empresa.txt`): o arquivo com o que o Domínio não lança sozinho e os `se-nao-…`
  das rotinas, no leiaute 37 do importador. O Samuel, em 07/12/2026 às 22h59, deu o **"pode"** pra fazer o mesmo, esta
  noite, com **todas as empresas dos grupos 1 e 2**.
- **Os grupos** (o jeito de fazer, pelo banco na contabilidade): **1**, só caixa (nunca teve banco no Domínio, ou o
  banco parou mais de 3 meses antes do primeiro mês aberto); **2**, o banco lançado até onde a contabilidade foi feita;
  3, o extrato importado; 4, fora do Domínio. **Esta fila é só dos grupos 1 e 2.** Pelo sistema, em 07/12 às 23h: 39
  empresas no grupo 1, com 313 meses abertos, e 29 no grupo 2, com 331. Das 68, 57 são do Simples, 6 do Lucro
  Presumido e 5 imunes (associações); 33 têm funcionário; 58 têm o arquivo das guias pagas pelo Integra; 16 não têm
  nenhum mês feito no escritório (quase todas entraram em 2026); 11 têm meses abertos em 2025.
- **O sistema agora diz ao PC os meses abertos de cada empresa** (a função `ponte`, publicada em 07/12):
  `{versao: 1, tipo: 'contabil', pedir: 'meses'}` → `{ate, empresas: [{codigos, grupo, inicio, abertos, em_andamento}]}`.
  `codigos`: os códigos do Domínio da empresa (quase sempre um); `abertos`: os meses 'AAAA-MM' que o Controle das
  contabilidades não dá como feitos nem sem movimento, do início dela até o `ate`; `em_andamento`: os que a Adaini
  marcou como começados; `ate`: o último mês desta vez, **10/2026** (o DAS e a folha de 11/2026 ainda vencem). Mês que
  não está em `abertos` é **fechado**: nele nada entra.
- **O que vale, decidido em 18/11 ("o jeito simples de fechar 2026")**:
  1. No Domínio, quem cuida da contabilidade roda as rotinas: a apuração (a provisão dos impostos) e as integrações
     que pararam (o pagamento da folha, o dos fornecedores). **Cada coisa entra por um caminho só**: por isso o que a
     rotina faria vai num arquivo `se-nao-…`, que só entra se a rotina não lançar.
  2. Um arquivo importado de uma vez com o que o Domínio não lança sozinho: o pagamento do DAS e das guias **no dia e
     no valor pagos** (a consulta de pagamentos do Integra), os honorários e o recebimento das vendas.
  3. **2026 fecha pelo caixa**, mesmo onde há banco: o banco se ajusta a partir de 2027. No fim do ano, o saldo do
     extrato do cliente vira uma transferência entre o caixa e o banco, num lançamento (o valor vem do cliente).
  4. Do cliente, em 31/12: o estoque de 2025 e o de 2026 (o custo do ano entra num lançamento só) e o saldo do banco.
  5. Fora do arquivo, pra depois: o custo das mercadorias, o caixa que sobra, o contas a pagar do lado contrário da
     natureza e a retirada do sócio.
- **Os honorários desta vez saem do padrão da própria empresa**, marcados "conferir o valor". O dia e o valor de
  verdade estão no Conta Azul do escritório, que não chega ao PC: o Claude manda numa próxima passada, e só a parte
  dos honorários é refeita.

## Regras
- **As das três filas do teste valem todas**, pra todas as empresas, sem exceção: **nenhuma empresa com nome, código
  ou CNPJ** no repositório, no registro, no DUVIDAS, no commit ou na conversa; todo valor em reais, os códigos
  reduzidos, a saída das consultas, os relatórios e os arquivos **só no PC**, em `C:\ponte-dominio\fechamento\contabilidades\`
  (uma pasta por empresa, com o código do Domínio como nome); o histórico dos lançamentos não é lido; a descrição das
  contas só dentro de filtro; **não abra o `C:\ponte-dominio\config.ini`**, nem os `.pfx`; cada consulta em até 3
  minutos.
- **Na conversa, a empresa é a posição dela na lista** ("a 12ª da lista"), nunca o código. O comando também:
  `--empresa 12`.
- **O eco do `dominio sql`** (o que vazou em 26/11): o script **não chama o `dominio sql`**. Ele abre a conexão uma
  vez, pelo módulo da ponte (`ponte/dominio.py`, como o `dominio sql` abre), roda cada consulta com **a mesma trava**
  (o `problema_da_consulta` antes, e o `coluna_pessoal` nas colunas do resultado: consulta com coluna de dado pessoal
  não é gravada nem mostrada), grava a saída direto em arquivo e põe na tela só "empresa N de M · consulta · linhas ·
  segundos". **Nunca** o texto da consulta, o código, o CNPJ, um valor ou um dia de pagamento na tela.
- **O pedido dos meses**: o script chama a função com a configuração da ponte (`config.carregar()`: o endereço, a chave
  pública e a chave da ponte), como o `pedir_empresas` de `ponte/entradas.py`, sem mostrar nada dela; grava a resposta
  em `C:\ponte-dominio\fechamento\contabilidades\lista.json` e mostra só as contagens.
- **O arquivo das guias do Integra** (`C:\ponte-dominio\receita\pagamentos\<CNPJ>.json`): o script lê, nunca mostra.
- **Nunca em mês fechado**: o que é de um mês fechado entra no último dia do **primeiro mês aberto** da empresa,
  dizendo no histórico de que mês é, e só quando a prova (item 1.4) mostra que falta no Domínio.
- **Não rode nada entre 6h50 e 7h20, nem entre 8h20 e 9h00**: são as tarefas do dia. Não rode a ponte (nem o `rodar`,
  nem a da Receita, nem o `conferir` da Receita), não dispare as tarefas do Agendador e não rode o `instalar.ps1`.
- Código: crie e mexa **só** em `ponte/rascunhos/contabilidades.py`, em `ponte/rascunhos/contabilidades_*.sql` (o código
  da empresa é o marcador `{EMPRESA}`, e o comentário das consultas não leva o marcador) e nos dois arquivos desta fila.
  Pode importar, sem mudar, os `teste_*.py`. **Não mexa** em `ponte/consultas/`, `ponte/*.py`, `ponte/receita/`,
  `supabase/`, nas telas nem nos testes.
- Commits em pt-BR.

## Antes de começar
1. Precisa da conexão com o Domínio: `py -3 -m ponte conferir` **uma vez**, da pasta `C:\ponte-dominio\app` (é uma
   tentativa de login). Não abriu pela rede: **pare sem criar o ramo**; a fila fica pro plantão seguinte. Não abriu
   por usuário ou senha (`28000`, `-103`): **não tente de novo**; crie o ramo, anote e faça o push. No registro, só os
   códigos, sem o IP e sem a mensagem do driver.
2. Então:
```
git fetch origin --prune
git checkout main
git pull
git checkout -b fila-07-12-contabilidades
py -3 tests/ponte.test.py
```
   O teste da ponte tem de terminar em "Tudo certo.". Se não terminar, **pare aqui**: registro e push.
3. **A lista**: `py -3 ponte/rascunhos/contabilidades.py --lista` grava o `lista.json` e mostra, por grupo, quantas
   empresas e quantos meses abertos. Tem de dar perto de **39 e 313** no grupo 1 e **29 e 331** no grupo 2 (a Adaini
   pode ter marcado algum mês desde 07/12: anote a diferença e siga). A função recusou ou não respondeu: **pare**,
   registro e push, com o HTTP e a mensagem da função (ela vem em português, sem dado de empresa).

## 1. O script geral (`ponte/rascunhos/contabilidades.py`)
Pra cada empresa dos grupos 1 e 2 com mês aberto, na ordem da lista, numa pasta só dela. O que as três filas do teste
fizeram, com o período de cada empresa no lugar das datas fixas: **o passado de referência** são os 12 meses antes do
primeiro mês aberto (o que vem antes de 2025 o Controle não tem: conte como fechado); **os meses abertos** são os da
lista. As consultas `teste_*.sql` com data fixa (`teste_contador`, `teste_saldo_inicial`, `teste_valores`…) viram
`contabilidades_*.sql` com o período em parâmetro.

### 1.1 A leitura
- Tudo do item 1 da fila de 17/11, nos dois períodos: os lançamentos por origem e mês (a origem 1 separada em digitada
  e importada); o que o contador lançou na referência, por par de grupos (em quantos meses, o dia, o lote); de onde sai
  o valor de cada par fixo; o que a integração lança (a venda contra o caixa ou contra clientes, a compra contra
  fornecedores ou contra o caixa, a folha e o pagamento dela, a apuração); os saldos no fim de cada mês; o estoque e o
  custo; as guias do Domínio (o DAS, a GPS, o FGTS e, no Presumido, os impostos que a apuração calcula).
- **A situação da empresa**, uma de três: **com passado** (6 meses ou mais da referência fechados no escritório, com
  lançamentos: o padrão sai deles, como no teste); **nova** (nenhum mês fechado no escritório: o padrão sai dos meses
  abertos, do que a integração e a apuração já lançam, e do plano de contas); **parcial** (o resto: o que der de cada
  um, dito).
- **O que o Domínio diz dos meses abertos**: o mês sem nada (sem lançamento, nota nem folha: provável sem movimento, a
  Adaini marca no Controle; sem arquivo); o mês com lançamento do contador (o Controle pode estar atrás: diga quantos e
  em que meses, pra Adaini conferir se não está feito); o mês marcado em andamento.

### 1.2 Os pontos a ajustar
As doze conferências da fila dos acertos (17/11), em cada empresa: a conta contra a natureza; o caixa que só sobe (em
meses de vendas); clientes sem baixa; fornecedores sem pagamento; o estoque e o custo (o custo de uma vez no ano, o
estoque em meses de compras); o imposto (a provisão e o pagamento, o saldo a recolher em quantidade de guias); a folha
e o pró-labore (o pagamento que parou, o INSS que acumula); os honorários; a retirada do sócio (o caixa sem explicação
depois dos acertos, em meses de vendas); o que entrou em dobro; o caixa depois de tudo; e o que mais os saldos
mostrarem. Os dois tipos de acerto, como lá: **com lançamento** (vai pros arquivos do 1.3) ou **no Domínio, por outro
caminho** (rodar a apuração, integrar de novo um mês, trocar a conta que a integração usa: vai pra lista "o que fazer
no Domínio"). O ponto que nasceu antes do passado de referência e a retirada do sócio ficam só descritos, pra decisão.

### 1.3 Os arquivos
Os de 24/11, com as mesmas colunas (`mes;data;conta_debito;conta_credito;valor;codigo_historico;historico;regra;fonte_do_valor;conferir;do_mes;lote`),
`;`, dd/mm/aaaa, vírgula decimal sem o ponto de milhar, UTF-8 com BOM, e cada um também no leiaute 37
(`…-leiaute.txt`, como em 24/11: o `0000` com o CNPJ da empresa, do cadastro do Domínio, só no PC). A marca "conferir"
vai no `.csv` e no relatório, **nunca no leiaute**. Só sai o arquivo que tem linha.

**`arquivo.csv`, o que sempre entra:**
1. **As guias pagas pelo Integra**, com o dia do pagamento dentro dos meses abertos (do primeiro dia do primeiro mês
   aberto até o fim de 10/2026), **no dia e no valor pagos**:
   - o **DAS** do mês: o tipo 9, sem referência, que vence depois do mês do período de apuração (a regra do
     `ehDasDoMes` de `assets/js/integracoes.js`: a guia que vence dentro do próprio mês é a **parcela de um
     parcelamento**, não o DAS do mês; a guia de vários meses paga cada mês pelas partes);
   - o **DARF da previdência** (os códigos da lista `PREVIDENCIA` do `teste_final.py`);
   - no **Presumido**, os outros DARF (o IRPJ, a CSLL, o PIS, a Cofins, o IRRF), e a **parcela de parcelamento**, em
     qualquer regime, só onde o passado mostra a conta do parcelamento.
   - **O par**: o principal contra **a conta que a provisão daquele imposto credita** (pela apuração ou pela folha
     integrada, no mesmo período) e o caixa a crédito. O passado confirma: onde 2025 pagava aquele imposto noutro par,
     anote a diferença e use o de 2025. Sem a provisão em lugar nenhum (nem no Domínio, nem no `se-nao-apurar`), e sem
     o passado: **pede decisão**, com a conta sugerida pelo grupo do plano modelo.
   - **A multa e os juros**, numa partida múltipla como em 24/11: a perna dos acréscimos na conta de juros que a
     empresa usou no passado (sem ela, a analítica de despesas financeiras com "juros" na descrição, dentro do filtro;
     sem nenhuma, pede decisão). A guia que não fecha (o principal, a multa e os juros não dão o total) não entra.
   - **Nada em dobro**: a guia cuja conta do imposto já foi debitada no Domínio com o mesmo valor (até R$ 1,00), no mesmo
     mês ou no seguinte, **com qualquer contrapartida** (o caixa ou o banco: no grupo 2 o banco pode ter pago), não
     entra. A guia de um período de mês fechado, paga num mês aberto, entra no dia do pagamento. A paga num mês fechado
     e que falta no Domínio entra no último dia do primeiro mês aberto, como as GPS de 2025 do teste.
2. **Sem o arquivo do Integra** (a empresa não deu a procuração desse serviço): o DAS e a GPS pelo valor que o Domínio
   apurou (o imposto 44 e a `foguiainss`), da competência anterior, no dia que o passado usava, marcados "conferir: sem
   a consulta de pagamentos; confira no PGDAS e no e-CAC se foi pago e quando". Na empresa nova, o dia 20.
3. **O FGTS**, de quem tem funcionário: a guia do Domínio (`fofgtsfilial.total_fgts`) da competência anterior, contra a
   conta que a folha credita, no dia que o passado usava (na nova, o dia 20), marcado "conferir: o dia do pagamento". O FGTS não está na consulta do Integra.
4. **Os honorários**, só onde o passado os lançava: a provisão e o pagamento, nos pares e nos dias do passado, no valor
   do último mês fechado, marcados "conferir o valor: o Claude manda os do Conta Azul". Na empresa nova, nenhum (vai
   pra lista).
5. **O recebimento das vendas**: onde a venda dos meses abertos vai pra clientes e nada baixa, uma linha por mês, no
   último dia, no valor da venda do mês em clientes, marcada "conferir: recebido no mês?".
6. **Os outros pares fixos do passado** (em 10 dos 12 meses da referência ou mais, com valor fixo ou com fonte no
   Domínio), como o rascunho de 17/11, marcados "conferir". O que o 1.3 da fila de 17/11 deixava de fora segue de fora
   (o custo, os juros e as tarifas soltos, o eventual).

**Os `se-nao-…`, o que só entra se o Domínio não lançar** (um caminho só pra cada):
- `se-nao-apurar.csv`: a provisão dos impostos que a apuração do Domínio faz (o DAS pelo imposto 44; no Presumido, os
  outros), nos meses abertos sem a apuração lançada, no par que o passado usava (na nova, a conta de imposto a recolher
  pelo grupo do plano modelo, se for uma só; senão, pede decisão), no último dia do mês;
- `se-nao-folha.csv`: o pagamento da folha (o líquido do pró-labore e dos salários da competência anterior), onde a
  integração da folha não lança o pagamento nos meses abertos e o passado o tinha;
- `se-nao-fornecedores.csv`: o pagamento dos fornecedores (um prazo só: no mês da compra), onde a compra vai pra
  fornecedores e nada a paga nos meses abertos.

Cada `se-nao-…` deixa de fora o mês em que o Domínio já lançou aquilo pela rotina.

**No grupo 2**: tudo dos meses abertos pelo caixa (o item 3 do jeito simples). O banco fica como está: o que já foi
lançado nele nos meses abertos fica, e a regra do dobro cobre. A transferência entre o caixa e o banco no fim de cada
ano aberto (31/12/2025, se a empresa tem 2025 aberto, e 31/12/2026) **não é gerada**: o valor vem do extrato do cliente
(vai pra lista "do cliente", com o saldo do banco no Domínio hoje, só no relatório).

### 1.4 A conferência de cada empresa
1. **Os saldos no fim de cada mês aberto**, com o `arquivo.csv` e os `se-nao-…` (o caso de nada rodar no Domínio): o
   caixa (**nunca negativo, nem num dia**: se ficar, diga qual linha resolve, quase sempre o recebimento das vendas, ou
   ponha em "pede decisão"), o imposto e o INSS a recolher (em quantidade de guias em aberto), os honorários, clientes,
   fornecedores.
2. **A prova no passado**: o mesmo gerador nos meses da referência, como se estivessem abertos, contra o que foi
   lançado de verdade: quantos batem no dia e no valor, quantos só no valor, quantos faltam no Domínio, quantos
   sobram. Na empresa nova, não há prova (dito).
3. **Nada em dobro**: nenhuma linha dos arquivos igual a um lançamento do Domínio (o par, o dia e o valor), nenhuma
   repetida dentro de um arquivo ou entre eles.

### 1.5 As marcas que travam ou mudam a ordem
De cada empresa, sim ou não:
- **o zeramento do ano já existe no Domínio** num ano com mês aberto: importar lançamento em conta de resultado nesse
  ano pede refazer o zeramento depois (a ordem da empresa diz isso);
- **a data de fechamento do Domínio** (os parâmetros da contabilidade) depois do primeiro mês aberto: o importador recusa
  a data anterior, e a data tem de ser aberta antes;
- **o saldo de abertura que falta** (na empresa nova: as contas do balanço sem saldo antes do primeiro mês aberto);
- **a filial sem lançamento** (a contabilidade pode estar na matriz: dito, sem arquivo);
- **o estoque**: as compras de 15% das vendas ou mais nos meses abertos, ou conta de estoque com movimento: pedir ao
  cliente o estoque de 31/12/2025 e o de 31/12/2026.

### 1.6 O relatório de cada empresa (`relatorio.html`)
Em português simples, sem palavra de programa, como o de 24/11. No começo, **"Por onde começar"**: o que rodar no
Domínio antes (a apuração, as integrações), as linhas "conferir" a resolver, a importação (o `arquivo-leiaute.txt`, e
só os `se-nao-…` do que o Domínio não lançou), o que conferir depois (o quadro dos saldos) e as marcas do 1.5. Depois:
os arquivos linha a linha; a leitura; os pontos a ajustar; a conferência e a prova; o que pede decisão; o que pedir ao
cliente (o estoque, o extrato de 31/12, o saldo de abertura).

## 2. A ordem de rodar (as provas antes)
1. **A empresa do teste**, numa pasta à parte (não a `teste\`): o script tem de refazer o que o `teste\final\` tem, pelo
   par, o dia e o valor: as 24 guias pagas, as 2 GPS de 2025 em 30/11/2025 e os três `se-nao-…`. Os honorários e o
   recebimento das vendas saem diferentes de propósito (lá, o Conta Azul e a decisão do Samuel; aqui, o padrão e a
   marca). Outra diferença: conserte o script antes de seguir. No DUVIDAS, a comparação por contagem.
2. **Quatro empresas de jeitos diferentes**, que o script escolhe pela lista e pelo que leu, sem dizer o código: uma do
   grupo 1 com passado e funcionário; uma do grupo 1 nova; uma do grupo 2 com 2025 aberto; uma do Lucro Presumido. Uma
   **revisão independente** delas (como em 24/11: três leitores, sem os dados do PC — a privacidade, o cumprimento da
   fila e a lógica — e cada achado conferido por outro revisor antes de mudar).
3. **Commit e push** do script e de um DUVIDAS parcial (só contagens): é o ponto de controle.
4. **As outras**, na ordem da lista. Empresa que dá erro no script: anote (a posição e o porquê, sem dado), deixe a
   pasta dela vazia e siga.
5. **O índice** (item 3).

## 3. O índice pra Adaini (`C:\ponte-dominio\fechamento\contabilidades\indice.html`)
Uma linha por empresa: **o código no Domínio** (é por ele que ela abre a empresa), o grupo, os meses abertos, a
situação, os arquivos e quantos lançamentos em cada um, o que rodar no Domínio antes, quantas linhas "conferir", o que
pede decisão, o que pedir ao cliente, a prova, as marcas do 1.5 e o link do relatório dela. **Da mais simples pra mais
difícil** (menos decisões, menos linhas "conferir", prova mais alta). No alto:
- **comece pela empresa do teste**: os arquivos dela são os de `teste\final\` (com os honorários do Conta Azul), e é nela
  que se confirma o leiaute 37 no importador (Utilitários › Importação › Importador). Se o leiaute for outro, o
  `--leiaute` refaz os arquivos de todas as empresas;
- a ordem de cada empresa, igual à do teste: as rotinas no Domínio, as linhas "conferir", a importação, a conferência
  dos saldos;
- **depois das rotinas no Domínio, rodar de novo o script da empresa** (o Samuel pede ao Claude, que manda pro PC): os
  `se-nao-…` foram montados com o Domínio de antes.

O script refaz tudo de uma empresa (`--empresa N`, N a posição na lista), de todas (`--todas`), só o índice
(`--indice`) e só o leiaute a partir dos `.csv` (`--leiaute`).

## 4. Revisão, DUVIDAS, registro e push
1. **Uma revisão independente** do script e do DUVIDAS no fim (a privacidade, o cumprimento da fila e a lógica), sem os
   dados do PC, como no item 2.2.
2. O `docs/FILA-CODE-2026-12-07-CONTABILIDADES-DUVIDAS.md`, **só com contagens e proporções**, nada de empresa: quantas
   empresas em cada grupo e situação; os arquivos e os lançamentos (por tipo: as guias pelo Integra, sem o Integra, o
   FGTS, os honorários, o recebimento, os pares fixos, cada `se-nao-…`); a prova (a distribuição: em quantas empresas
   o gerador acerta acima de 80%, de 50 a 80%, abaixo); os pontos a ajustar (em quantas empresas cada um aparece); o
   que pede decisão (os tipos e quantas vezes); as marcas do 1.5; os meses sem movimento e os com lançamento do
   contador; o tempo por empresa; a comparação com a empresa do teste (2.1); e o que não coube.
3. Os arquivos, os relatórios, o `lista.json` e o índice ficam só em `C:\ponte-dominio\fechamento\contabilidades\`.
4. O registro preenchido, `py -3 tests/ponte.test.py` verde, commit e `git push origin fila-07-12-contabilidades`.

## Registro de progresso
| Data | Item | Situação / observação |
|---|---|---|
| 07/12/2026 | Antes | Fila achada pelo plantão das 23h29 (o "pode" do Samuel foi às 22h59). A conexão com o Domínio abriu no `py -3 -m ponte conferir` (uma vez). Ramo criado da `main` (471f8ad) às 23h30; `py -3 tests/ponte.test.py`: "Tudo certo.". A lista (`--lista`): no grupo 1, 39 empresas e 313 meses abertos; no grupo 2, 29 e 331 — iguais aos da fila. 68 empresas nesta fila. |
| 07/12/2026 | 1 | O script `ponte/rascunhos/contabilidades.py` e as 10 consultas `ponte/rascunhos/contabilidades_*.sql` (o período em parâmetro, o código da empresa no marcador `{EMPRESA}`, sem o histórico, a descrição das contas só nos filtros), cada consulta pela trava do `dominio sql`. Nenhuma recusada; uma coluna mudou de nome pra passar pela trava (no DUVIDAS). |
| 08/12/2026 | 2.1 | A empresa do teste, numa pasta à parte: as 24 guias, as 2 GPS de 2025 e os três `se-nao-…` iguais aos do teste pelo par, o dia e o valor; só os honorários e o recebimento diferentes, como a fila prevê (as contagens no DUVIDAS). Duas diferenças consertadas antes de seguir. Os arquivos do teste estão em `teste\`, não em `teste\final\` (no DUVIDAS). |
| 08/12/2026 | 2.4 | Feito junto com o 2.2, pra escolher as quatro pelo que o script leu: as 68 lidas. A primeira leitura parou na 28ª, às 0h26, com a conexão caída (o driver: `OperationalError`), e as seguintes falharam na hora; o script passou a reabrir a conexão (e a parar se ela não volta), e a releitura da 28ª à 68ª foi de 01h32 a 02h07, sem queda. Nenhuma empresa ficou com erro. |
| 08/12/2026 | 2.2 | As quatro de jeitos diferentes: a 1ª da lista (grupo 1, com passado e funcionário), a 53ª (grupo 1, nova), a 12ª (grupo 2, com 2025 aberto) e a 25ª (do Presumido). A revisão independente: três leitores sem os dados do PC (a privacidade, o cumprimento da fila e a lógica), 24 achados, cada um conferido por outro revisor: 21 confirmados e aplicados, 3 derrubados (a lista no DUVIDAS). Os mais graves: a regra do dobro olhava só o próprio mês (o "mês seguinte" não andava) e a guia de mês fechado entrava só pela prova — 236 guias que o Domínio já tinha por outro caminho entrariam em dobro. Depois, as 68 refeitas sem consultar o Domínio, e a empresa do teste conferida de novo: igual. |
| 08/12/2026 | 2.3 | Ponto de controle: commit e push do script, das consultas, do DUVIDAS parcial e deste registro. Falta o índice (item 3) e a revisão do fim (item 4.1). |
| 08/12/2026 | Conferência | Pelo Claude da sessão do Samuel, às 02h30: o ponto de controle revisado e publicado na `main` (o registro, o DUVIDAS parcial, o script e as consultas). Só contagens e proporções; nenhuma empresa, código, CNPJ, valor ou dia de pagamento; o script e as consultas sem dado de empresa (o código do teste vem do `empresa.txt` do PC) e sem abrir o `config.ini`. Os números da lista batem com os da fila (39 e 313, 29 e 331). O achado da pasta do teste (`teste\`, não `teste\final\`) foi levado pra fila de 08/12. Desde as 2h, a função `ponte` (versão 25, commit 86337f1) liga mais duas empresas ao Conta Azul: 64 pelo `id`, 23 pelo `nome` e 2 sem. |
| 08/12/2026 | 3 | O índice pra Adaini, `C:\ponte-dominio\fechamento\contabilidades\indice.html` (só no PC): as 68 empresas, da mais simples pra mais difícil, cada uma com o código no Domínio, o grupo, os meses abertos, a situação, os arquivos e os lançamentos de cada um, o que rodar no Domínio antes, as linhas "conferir", o que pede decisão (quantos e quais), o que pedir ao cliente, a prova, as marcas e o link do relatório. No alto, o "comece pela empresa do teste" (os arquivos dela são os de `teste\`) e a ordem de cada empresa; a linha da empresa do teste diz "não importe estes". Nenhuma empresa ficou com erro. |
| 08/12/2026 | 4.1 | A revisão do fim, no script como ficou e no DUVIDAS: três leitores sem os dados do PC, 20 achados, cada um conferido por outro revisor: 16 confirmados e aplicados, 4 derrubados (no DUVIDAS). Os mais graves: a regra do saldo ainda deixava entrar a guia do passado já paga junto com outra (agora desconta o que as guias dos meses abertos liquidam: as guias de mês fechado no arquivo foram de 76 pra 57), e as notas de serviço ficavam fora da consulta das notas. A consulta das notas foi relida nas 68 (das 03h15 às 03h17, só ela, a mesma trava); as 68 refeitas sem consultar o Domínio; a empresa do teste conferida de novo: igual. |
| 08/12/2026 | 4.2 a 4.4 | O DUVIDAS final (só contagens e proporções). Os arquivos, os relatórios, o `lista.json` e o índice só no PC. `py -3 tests/ponte.test.py`: "Tudo certo.". Commit e `git push origin fila-07-12-contabilidades`. **A fila de 08/12 (os honorários) pode começar.** |
| 08/12/2026 | Conferência | Pelo Claude da sessão do Samuel, às 03h25: a versão final revisada e publicada na `main` (o registro, o DUVIDAS final, o script e as consultas). Só contagens e proporções; nenhuma empresa, código, CNPJ, valor ou dia de pagamento. A revisão do fim baixou as guias de mês fechado no arquivo de 76 pra 57 (a regra do saldo passou a descontar o que as guias dos meses abertos liquidam) e trouxe as notas de serviço pra leitura. A fila de 08/12 (os honorários pelo Conta Azul) pode começar, com a função `ponte` na versão 25 (64 pelo `id`, 23 pelo `nome` e 2 sem). |
