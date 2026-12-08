# Fila de 07/12/2026 — as contabilidades dos grupos 1 e 2: o que se achou e as dúvidas

> Só contagens e proporções, de todas as empresas juntas. Nenhuma empresa, código, CNPJ, valor ou dia de pagamento: tudo
> isso, os arquivos, os relatórios e o `lista.json` ficam só no PC, em `C:\ponte-dominio\fechamento\contabilidades\`.
> **Parcial (o ponto de controle do item 2.3)**: as 68 empresas já foram lidas e montadas, e a revisão independente do
> item 2.2 já foi aplicada; falta o índice (item 3), a revisão do fim (item 4.1) e a versão final deste arquivo.

## A lista (o "Antes")
- A função `ponte` respondeu com 89 empresas do Controle e os meses abertos até 10/2026: no grupo 1, **39 empresas e
  313 meses abertos**; no grupo 2, **29 e 331**; no grupo 3, 18 e 85; no grupo 4, 3 e 26. Iguais aos números da fila:
  nenhuma diferença a anotar.
- Desta fila (grupos 1 e 2 com mês aberto): **68 empresas e 644 meses abertos**; 11 com meses de 2025 abertos (51
  meses); nenhum mês marcado em andamento.

## As empresas
- Pela situação: grupo 1 — 23 com passado, 3 parciais, 13 novas; grupo 2 — 25 com passado, 1 parcial, 3 novas.
  As 16 novas batem com as "16 sem nenhum mês feito no escritório" da fila.
- O regime, pelo que o Domínio apura e pelas guias do Integra (o script não recebe o regime do cadastro): 58 do Simples,
  4 do Presumido (ou do Real) e 6 sem DAS nem IRPJ. A fila diz 57, 6 e 5 imunes. **As diferenças**: uma empresa paga o
  DAS todo mês pelo Integra e o Domínio apura dela outros impostos, mas não o DAS (o imposto 44): o script a trata como
  do Simples (só quem é do Simples paga DAS). E uma das 6 "sem DAS nem IRPJ" é, provavelmente, uma do Presumido sem
  nenhum lançamento nem apuração nos meses abertos: nela nada muda (sem apuração, não há o que provisionar).
- Com o arquivo das guias do Integra: 60 (a fila diz 58; o script conta a empresa com o arquivo no PC, mesmo sem guia
  nos meses lidos). Com funcionário (a folha calculada no Domínio): 35 (a fila diz 33).

## A leitura no Domínio
- As 11 consultas de cada empresa (o plano, a empresa, o zeramento, o saldo inicial, o contador, os valores, as notas,
  os lançamentos e o dia a dia de cada mês) passaram pela trava do `dominio sql` (o `problema_da_consulta` antes e o
  `coluna_pessoal` nas colunas): nenhuma recusada. Uma coluna das contas teve de mudar de nome (`tem_pis` virou
  `tem_pispasep`), porque a trava reconhece "pis" como dado pessoal.
- O tempo das consultas por empresa: mediana de 64 s, a maior de 122 s; 67 minutos somadas as 68. Nenhuma consulta
  passou de 3 minutos. Montar as 68 a partir do que foi lido (sem consultar): 6 s.
- **A conexão caiu uma vez**: na primeira leitura de todas, a 28ª empresa deu erro do driver no meio de uma consulta
  (o `OperationalError`), e as 40 seguintes falharam na hora, com a conexão morta. O script passou a, quando a conexão
  cai (o estado 08 do ODBC, o tempo esgotado ou a conexão fechada), abrir outra depois de 20 s e tentar a consulta de
  novo uma vez; se não abrir, a rodada para (nunca um login a cada empresa, e com usuário ou senha recusados diz pra
  não tentar de novo). Na tela, só o estado do ODBC e o número do erro, nunca a mensagem do driver. A releitura da 28ª
  à 68ª, de 01h32 a 02h07, foi sem queda nenhuma.

## Os arquivos (todas as empresas juntas)
- `arquivo.csv` em 59 empresas (2.078 lançamentos); `se-nao-apurar.csv` em 47 (424); `se-nao-folha.csv` em 41 (615);
  `se-nao-fornecedores.csv` em 28 (725). Cada um também no leiaute 37.
- Por tipo: as guias pelo Integra — o DAS 379, a previdência 434, o DARF no Presumido 8, a parcela de parcelamento 25 —,
  as guias pagas em mês fechado que faltam no Domínio 76, o DAS e a GPS sem o Integra 17, o FGTS 282, os honorários
  423, o recebimento das vendas 424, os outros pares fixos 10; e os `se-nao-…`: a provisão 424, a folha 615, os
  fornecedores 725.
- **Sem arquivo nenhum: 9 empresas**, todas explicadas: 2 filiais sem nenhum lançamento no Domínio (a fila: "a
  contabilidade pode estar na matriz: dito, sem arquivo"); 2 novas sem lançamento nem nada apurado (pedem o saldo de
  abertura); 3 sem DAS nem IRPJ e sem nada que o passado lançasse todo mês; e 2 em que tudo o que havia pra gerar pede
  decisão (as guias sem a provisão no Domínio nem o passado: a conta não se sabe).
- Linhas "conferir": 2.135. O que pede decisão: 80 itens (cada tipo de guia sem conta conta uma vez por empresa).

## A guia de mês fechado e o dobro
- **A guia paga num mês fechado que falta no Domínio** (como as 2 GPS de 2025 do teste): a primeira versão perguntava só
  aos lançamentos do contador (a prova) se a guia estava lá, e dava 313 guias a lançar no último dia do primeiro mês
  aberto. O script passou a procurar cada guia em todo o Domínio, como a regra do dobro da fila manda pra toda guia (a
  conta do imposto debitada com o mesmo valor, no mês do pagamento ou no seguinte, com qualquer contrapartida e qualquer
  origem): **236 delas o Domínio já tinha por outro caminho** (uma importação, uma integração, o lançamento pelo
  total com os juros, o mês seguinte) e entrariam em dobro. Cada lançamento do Domínio vale pra uma guia só, o que a
  prova já casou com outra guia não vale, o do mesmo dia vem primeiro, e as guias dos meses abertos antes das do
  passado (a do passado não toma o lançamento de uma guia de mês aberto).
- E a guia do passado só entra quando o imposto a recolher, no fim do último mês fechado, ainda tem o saldo da provisão
  sem pagamento (senão o pagamento pode ter ido junto com outro, ou noutra conta): **13 casos foram pra "pede decisão"**.
  Ficaram **76** guias de mês fechado no arquivo. A empresa do teste segue igual (as 2 GPS de 2025 continuam saindo).
- **Nada em dobro**, no fim: nenhuma linha igual a um lançamento do Domínio (o par, o dia e o valor), nenhuma repetida
  dentro de um arquivo ou entre eles. **Iguais no par, no dia e no valor, de guias diferentes: 5, em 1 empresa** — guias
  de INSS de competências diferentes, com o mesmo valor, postas no mesmo último dia do primeiro mês aberto. Não é dobro
  (o histórico diz a competência de cada uma), e o relatório da empresa diz isso.
- As guias que o Domínio já tinha, somadas (as dos meses abertos e as do passado): 279, que não entraram.

## A prova no passado
- Em 48 empresas: acima de 80%, 17; de 50 a 80%, 15; abaixo de 50%, 16. Sem prova: 20 (as 16 novas, 3 parciais e 1
  com passado em que o gerador não tem nada a provar).
- Somadas: 971 no dia e no valor, 163 só no valor, 105 com o valor diferente, 397 que faltam no Domínio, 123 que sobram.

## Os pontos a ajustar (em quantas empresas cada um aparece)
1 (a conta contra a natureza) 44 · 2 (o caixa que só sobe) 4 · 3 (clientes sem baixa) 53 · 4 (fornecedores sem
pagamento) 38 · 5 (o estoque e o custo) 40 · 6 (o imposto) 46 · 7 (a folha e o pró-labore) 46 · 8 (os honorários) 35 ·
9 (a retirada do sócio) 44 · 10 (o que entrou em dobro) 23 · 11 (o caixa depois de tudo) 18 · 12 (o que mais os saldos
mostram) 44.

## O que pede decisão (os tipos e quantas vezes)
- As guias sem conta, uma vez por empresa e tipo: a parcela de parcelamento sem a conta do parcelamento no passado, 14;
  a previdência sem a provisão pela folha integrada nem o passado, 10; outro DARF sem a conta, 10; o DAS sem a conta ou
  sem a provisão, 8.
- As guias pagas em mês fechado que faltam nos lançamentos e cujo saldo não cobre o pagamento: 13.
- O caixa negativo em algum dia dos meses abertos: 18 empresas — 11 mesmo com o recebimento das vendas e no fim de
  algum mês; 4 só dentro do mês (os pagamentos vêm antes do recebimento, que está no último dia; a linha que resolve é o
  dia do recebimento); 3 sem o recebimento.
- O FGTS sem a conta que a folha credita: 4. A provisão do DAS de meses com venda e sem o valor no Domínio nem no Integra:
  2. A provisão de imposto que o Domínio apura sem o par no passado: 1.

## As marcas (1.5)
O estoque (compras de 15% das vendas ou mais, ou conta de estoque com movimento): 40 · o saldo de abertura que falta:
11 · o zeramento já existe num ano com mês aberto: 3 · a empresa sem nenhum lançamento: 4 · a filial sem lançamento: 2 ·
a data de fechamento do Domínio depois do primeiro mês aberto: nenhuma.

## Os meses abertos, pelo Domínio
Sem nada (sem lançamento, nota, folha nem guia paga no Integra): 58 meses, em 10 empresas — **ficam sem arquivo**: o que
cairia neles (os honorários, a folha, o FGTS, os pares fixos) não entra, e o relatório diz o que ficou de fora, pra se
rodar o script de novo se a Adaini não marcar o mês sem movimento. Com lançamento do contador: 45 meses, em 18 empresas.

## O que pedir ao cliente e o que fazer no Domínio
- Ao cliente (56 empresas): o estoque de 31/12/2025 e de 31/12/2026, 40; o extrato de 31/12 de cada ano aberto, 29 (as
  do grupo 2); o saldo de abertura, 11.
- No Domínio (vezes que aparece, somadas as empresas e os meses): integrar a escrita fiscal do mês, 48; rodar a
  apuração (a provisão dos impostos, nos dois regimes), 47; conferir a integração do pagamento da folha que parou, 41;
  conferir o acumulador das entradas, 28; a folha que provisiona e nada paga, sem o pagamento no passado, 3; rodar a
  apuração do Simples na empresa em que o Domínio não apura o DAS, 1.

## A empresa do teste (2.1)
Numa pasta à parte (não a `teste\`), contra os arquivos do teste, pelo par, o dia e o valor:
- **o que sempre entra**: 47 iguais — as 24 guias pagas nos 12 meses abertos (com as pernas das partidas múltiplas) e as
  2 GPS de 2025 no último dia do primeiro mês aberto. Só no teste, 24: os honorários (12 pagamentos e 9 provisões), o
  adicional e os 2 serviços extras. Só aqui, 21: os honorários do padrão (12 pagamentos e 9 provisões). O recebimento
  das vendas sai com a mesma chave nos 10 meses, só com o histórico diferente ("RECEBIMENTO" aqui, "ACERTO RECEBIMENTO"
  lá). As diferenças são as que a fila prevê (lá, o Conta Azul e a decisão do Samuel; aqui, o padrão e a marca).
- **os três `se-nao-…`**: a provisão, 12 de 12; a folha, 11 de 11; os fornecedores, 12 de 12.
- Na primeira montagem, uma das GPS de 2025 não saía (o valor do INSS, igual todo mês, casava com o pagamento de outra
  competência no Domínio): o script passou a usar cada lançamento do Domínio pra uma guia só, o do mesmo dia primeiro.
  E as guias de previdência saíam todas com "conferir": o código 1410 é o DARF da DCTFWeb, não uma parte de outro
  imposto (corrigido).
- **Onde estão os arquivos do teste**: a fila diz `teste\final\`, mas o `teste_final.py` (26/11) grava o
  `arquivo-final.csv` e os três `se-nao-…` em `C:\ponte-dominio\fechamento\teste\`; o `final\` guarda só as saídas das
  consultas e o relatório de 18/11. O script, o índice e o relatório seguem `teste\`. O índice marca a linha da empresa
  do teste ("não importe estes: são a prova"), e o relatório dela diz o mesmo no começo.

## A revisão independente das quatro empresas (2.2)
- As quatro, escolhidas pelo script pela lista e pelo que leu, entre as que têm arquivo: a 1ª da lista (grupo 1, com
  passado e funcionário), a 53ª (grupo 1, nova), a 12ª (grupo 2, com 2025 aberto) e a 25ª (do Presumido).
- Três leitores, sem os dados do PC (só a fila, as filas do teste e o código): a privacidade, o cumprimento da fila e a
  lógica. **24 achados; cada um conferido por outro revisor; 21 confirmados, 3 derrubados.** Todos os 21 foram
  aplicados antes deste ponto de controle:
  - **o mês seguinte não andava** (a regra do dobro "no mês ou no seguinte" olhava só o próprio mês, e a janela da
    provisão do DARF também);
  - a guia do passado lançada só pela prova, sem a regra do dobro (o que deu os 236 acima);
  - a conta tirada só do plano de contas, sem provisão nem passado, pagava assim mesmo: agora pede decisão;
  - o Simples reconhecido também pela guia do DAS no Integra (a empresa que não apura o DAS no Domínio);
  - o código 1708 (o IRRF sobre serviços de pessoa jurídica) estava na lista da previdência do `teste_final.py`: saiu
    da lista e foi pras partes de outro imposto;
  - a provisão do DARF achada só pela apuração ou pela folha integrada (antes aceitava o crédito da escrita fiscal);
  - a guia do DAS de vários meses: o histórico com os meses e a provisão de cada mês pela parte dele;
  - os meses sem nada ficam sem arquivo (a fila, 1.1);
  - os pares fixos não repetem o recebimento das vendas nem o pagamento dos fornecedores, e o dobro deles aceita
    qualquer caixa ou banco;
  - a partida de um lado só (a partida múltipla de vários pra vários) não vira par nem linha no arquivo;
  - a apuração nos dois regimes na ordem de cada empresa ("rodar no Domínio antes");
  - o caixa negativo só dentro do mês, separado do que fica negativo no fim;
  - a empresa que dá erro fica sem arquivo, sem relatório e sem resumo (antes ficava com os da rodada anterior), e a
    leitura que cai no meio não fica pela metade;
  - a reconexão: só na queda da conexão, e a falha de reabrir para a rodada;
  - qualquer erro fora do laço das empresas mostra só o tipo e a linha (nunca o caminho com o código da empresa);
  - o relatório: o que a integração lança por mês e par de contas, os saldos de todo o período e a partida múltipla
    dos pares.
- Os derrubados: a primeira conexão fora do tratamento de erro (a mensagem do driver não chega à tela), os códigos da
  lista conferidos antes de virar pasta (a lista vem da função do escritório) e a guia do DAS de vários meses num
  lançamento só (é o que a fila pede pro pagamento; o histórico foi acertado à parte).

## Um cuidado que falhou (registrado)
- Numa conferência na tela das linhas "conferir" da empresa do teste, um histórico cortado mostrou o **dia do mês** do
  pagamento de duas GPS de 2025 (só o dia: sem a empresa, o valor ou o mês). Nada foi pro repositório nem pros
  arquivos fora do PC. Desde então, toda conferência na tela troca os dígitos de históricos e regras por `#`.

## O que não coube (por enquanto)
- A revisão do fim (item 4.1) e o índice (item 3): no registro.
