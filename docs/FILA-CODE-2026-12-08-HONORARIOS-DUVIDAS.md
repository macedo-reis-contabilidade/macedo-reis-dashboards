# Dúvidas e números — a fila de 08/12/2026 (os honorários pelo Conta Azul)

> Só totais de todas as empresas juntas. Nenhuma empresa por nome, código ou CNPJ, e nenhum valor, dia ou contagem
> por empresa. O `honorarios.json`, os arquivos e os relatórios ficam só no PC, em
> `C:\ponte-dominio\fechamento\contabilidades\`. Nada foi importado nem lançado no Domínio, e a ponte não mudou.
>
> As 68 refeitas em 08/12/2026, às 04h18 (o ponto de controle, item 2.3, foi com 5: a empresa do teste e as quatro do
> item 2.2).

## 1. O pedido
- `py -3 ponte/rascunhos/contabilidades.py --honorarios --pedir`, em 08/12/2026 às 03h25, com o `ate` do `lista.json`.
  O resumo da função deu **89 empresas: 64 pelo `id`, 23 pelo `nome`, 0 ambíguas e 2 sem**, igual ao que a fila
  esperava. As parcelas por tipo: mensal 1.670, adicional 123, extra 373, renegociação 19, pessoal 92, repasse 369 e
  outro 10. O Conta Azul foi lido pelo sistema em 08/12/2026, às 03h20 de Brasília.
- Das **68 empresas desta fila** (as dos grupos 1 e 2 com mês aberto), todas vieram ligadas: **52 pelo `id` e 16 pelo
  `nome`**. Nenhuma ficou sem ligação: as 2 "sem" da função estão entre as 89, fora das 68.
- O Domínio não foi aberto. O `--honorarios` refaz cada empresa com as saídas que a fila de 07/12 gravou no PC; só a
  parte dos honorários muda, e o que depende dela é refeito (os saldos, a prova, o nada em dobro, o leiaute, o
  relatório e o índice).

## 2. A empresa do teste
- **Bate inteira com os arquivos de `teste\`**, pelo par, o dia, o valor e o histórico: as 12 provisões (12 de 12), os
  12 pagamentos (12 de 12) e o adicional de 2025 (1 de 1). Dos 2 serviços extras, o sem marca bate (1 de 1); o
  marcado "conferir" no teste (no Conta Azul, no nome de outra pessoa) não vem, como a fila previa: é um serviço
  pessoal do sócio, e foi pra "pede decisão" junto com o outro serviço pessoal dele (a retirada, se foi a empresa que
  pagou).
- **O conserto antes de seguir** (a fila, 2.1: "outra diferença: conserte antes de seguir"): na primeira rodada,
  parte das provisões e dos pagamentos diferia pelo mês. No Conta Azul, parte das mensalidades da empresa do teste tem
  a competência no **próprio mês do vencimento** (os contratos de antes), e não no mês anterior a ele, como quase todas
  as mensalidades do escritório. A fila de 24/11 leu o honorário de um mês como o que vence no seguinte. O script
  passou a tratar a mensalidade com a competência no mês do vencimento como a do **mês antes** (só a mensalidade; o
  adicional e os extras ficam com a competência que têm). Com isso, tudo bateu. Nas 68: das mensalidades
  com a competência e o vencimento, **1.167 têm a competência no mês antes do vencimento, 50 no próprio mês, 60 dois
  meses antes e 15 mais longe** (provavelmente o vencimento remarcado; nesses, vale a competência). A contagem das recuadas, de todas, vai pra
  seção 4.
- Os arquivos dela pra importar passam a ser os da pasta dela em `contabilidades\` (com os honorários do Conta Azul): a
  nota "não importe estes" sai da linha dela no índice e do começo do relatório dela, e o índice aponta pra eles. Os de
  `teste\` ficam só pra comparação.

## 3. As escolhas (na dúvida, a que muda menos)
1. **O mês do honorário** (acima, seção 2): a competência; a que está no mês do próprio vencimento é a do mês antes.
2. **A conferência com o passado (1.1)**: no jeito da provisão, a provisão de cada mês da referência, desde 12/2024,
   contra a mensalidade daquela competência; no jeito da despesa paga direto, contra o principal ou o bruto pagos no
   mês. **Sem nenhum mês comparável, mas com o Domínio tendo os honorários em algum mês do passado e o Conta Azul não
   tendo a mensalidade de nenhum deles** (fora o da parcela perdida): "a ligação não fecha" — o padrão de 07/12 e
   "pede decisão" (a revisão, achado 10).
3. **A empresa sem passado (1.2.8)**: a conta de despesa com "honor" na descrição, uma só. Com mais de uma, "pede
   decisão", como a fila manda, dizendo qual delas tem lançamento (sem escolher por ela). **O critério aplicado é a
   marca da consulta do plano de 07/12** (`contabilidades_contas.sql`: `UPPER(nome_cta) LIKE '%HONOR_RIO%'`, que acha
   "HONORARIO" e "HONORÁRIO"): a descrição da conta não fica na saída do PC, e esta fila não mexe nas consultas. Uma
   conta abreviada ("HONOR.", "HONOR CONTAB") não é achada; das 14 que pedem a conta (seção 4), pode haver alguma assim.
4. **O pagamento num mês fechado** (a regra de 07/12): o de honorário de mês aberto vai pro último dia do primeiro mês
   aberto (que não seja um mês sem nada) depois dele, com "(PAGO EM …)" no histórico — **só quando o Domínio não o tem
   no mês do pagamento nem no seguinte** (como as guias). O de honorário de mês fechado, pago num mês fechado, é do
   passado e não entra. O de honorário de mês fechado pago num mês aberto entra só com o saldo do a pagar no fim do
   bloco de meses fechados dele (antes do primeiro aberto: o fim do último mês fechado, como a fila diz); senão, "pede
   decisão". No jeito sem provisão (a despesa no dia do pagamento), o pago num mês fechado é despesa do passado e não
   entra (a fila: "só os pagos dentro dos meses abertos").
5. **O nada em dobro (1.2.9)**: o par, o mês e o valor (até R$ 1,00). No pagamento, o crédito pelo caixa ou pelo banco
   (no grupo 2 o banco pode ter pago, e a regra de 07/12 diz que o dobro cobre); na perna de uma partida múltipla do
   Domínio, pela perna de crédito do mesmo lote. A linha cujo par o Domínio já tem no mês **com outro valor** entra,
   marcada "conferir". O mês em que o Domínio já tem a despesa de honorários paga direto (contra o caixa ou o banco)
   tem a provisão marcada "conferir" (seria a despesa em dobro).
6. **O juro e a multa sem a conta de juros**: entra o principal (o a pagar fecha como o Conta Azul diz), e só o juro e
   a multa pedem decisão. **Isso difere das guias de propósito** (lá, sem a conta, a guia inteira não entra): a revisão
   pesou que tirar o pagamento deixaria o a pagar aberto contra o Conta Azul, que diz pago.
7. **O honorário da parcela paga**: o total; paga com desconto, o principal pago (o pago sem o juro e a multa da
   baixa), pra o juro e o desconto na mesma baixa não deixarem resto no a pagar.
8. **Os pagamentos que não somam o pago** (o espelho sem todas as baixas, ou uma baixa estornada que ainda está lá):
   entra o que foi lido, com a provisão e os pagamentos marcados "conferir" e a decisão; com a soma acima do pago (o
   estorno), os pagamentos daquela parcela não entram. Só as parcelas que pesam no período (a competência aberta, ou
   um pagamento dentro dele).
9. **O mês sem nada no Domínio** (07/12, 1.1): nada dos honorários entra nele (nem a provisão, nem o pagamento), e o
   relatório avisa que o Conta Azul tem pagamento ou mensalidade nesses meses — "se a empresa pagou, o mês teve
   movimento: conferir antes de marcar sem movimento no Controle".
10. **O adicional e os extras**: na despesa contra o caixa, no dia do pagamento. Provisionados só quando o passado os
    provisionava, conferido no mês da competência da própria parcela (ou do pagamento dela) na referência: a provisão
    do mês = a mensalidade + a parcela, até R$ 1,00.
11. **O que pede decisão** (fora a ligação que não fecha e a conta sem "honor"): a parcela perdida (o mês; o valor e os
    pagamentos em parte, na seção do relatório), o serviço pessoal do sócio pago, o pagamento de mês fechado sem o
    saldo, o juro sem a conta, os pagamentos que não somam o pago, o mês sem mensalidade (nos jeitos com o passado) e o
    pagamento adiantado, dentro do período, de honorário de mês depois dele.
12. **Rodar de novo depois das rotinas do Domínio**: o `--empresa` e o `--todas` sem o `--honorarios` (lendo o Domínio
    de novo) seguem com os honorários do Conta Azul quando o `honorarios.json` é do mesmo período que o `lista.json`;
    com outro, os do padrão, com o aviso de pedir de novo. O índice e o relatório dizem isso.

### A revisão independente (item 2.2)
Três leitores, sem os dados do PC (a privacidade, o cumprimento da fila e a lógica): 4, 13 e 13 achados, juntados em
22 pontos (vários se repetiam). Cada ponto foi a um segundo revisor, que tentou derrubá-lo lendo o código e, quando
precisou, rodando o script com dados inventados (nunca os do PC): **12 confirmados, 10 em parte e 1 derrubado** (23
vereditos: um ponto tinha duas partes). O derrubado: a mensalidade sem vencimento não chega da função (ela filtra
pelo vencimento). Os outros foram tratados como o segundo revisor recomendou, menos o do juro sem a conta (a escolha
6, mantida e anotada). As provas inventadas dos revisores rodaram de novo contra o código corrigido, e a empresa do
teste segue batendo inteira.

### Um deslize de privacidade (registrado, como em 07/12)
Ao rodar as cinco primeiras, a tela da conversa mostrou, **por posição na lista**, contagens tiradas do Conta Azul (as
linhas de honorários por tipo, os meses em aberto, o não lançado por tipo, o em dobro, o conferir e as decisões antes e
depois) e o jeito de cada uma das quatro escolhidas ao lado da posição — o que a fila proíbe ("nem uma contagem por
empresa"). Nenhum nome, código, CNPJ, valor ou dia foi mostrado, e nada disso foi pro repositório. O leitor da
privacidade apontou; desde então, a tela do `--honorarios` diz só "empresa N de M: feita", a escolha das quatro diz só
se os quatro jeitos foram achados (as posições ficam num arquivo do PC), o `--estrutura` não mostra os honorários, a
comparação com a empresa do teste diz só se cada tipo bate (sem as contagens) e o resumo, com a fila incompleta, diz só
quantas foram refeitas. (A leitura final achou que, no ponto de controle, o resumo ainda mostrava as linhas por tipo das
5 refeitas: só na tela, e foi o último conserto.)

O commit do ponto de controle (`a7b5b21`, já no ramo) levou ao repositório, antes da leitura final, três coisas que
ela apontou como de gravidade baixa: as posições das quatro escolhidas no registro, dois detalhes da empresa do teste
tirados do Conta Azul no DUVIDAS e no registro, e o que foi o serviço pessoal do sócio dela, escrito no código. Saíram
no commit seguinte; o histórico do ramo segue com eles (nenhum nome, código, CNPJ, valor ou dia).

### Pro Samuel decidir (escolhas que se afastam da letra da fila)
1. **O mês do honorário** (escolha 1): a regra saiu da empresa do teste e vale pras 68 (50 mensalidades recuadas). A
   conferência com o passado (1.1) é a única proteção nas outras; o relatório de cada uma diz quais meses abertos têm a
   competência recuada.
2. **A ligação que não fecha** (escolha 2): a fila diz que "nenhum mês comparável" usa o Conta Azul; o script manda pro
   padrão a empresa cujo Domínio tem os honorários e cujo Conta Azul não tem nenhuma mensalidade daqueles meses. Não
   pegou nenhuma das 68.
3. **O juro sem a conta** (escolha 6): o principal entra e só o juro pede decisão, ao contrário das guias. Não pegou
   nenhuma das 68.
4. **Rodar de novo sem o `--honorarios`** (escolha 12): o `--empresa` e o `--todas` passam a usar o Conta Azul quando o
   `honorarios.json` é do mesmo período (o rodar de novo do índice, depois das rotinas, sem voltar os honorários pro
   padrão). Se o Samuel preferir, o Conta Azul só com o `--honorarios`.

## 4. Os totais (as 68 juntas)
- **A ligação**: 52 pelo `id`, 16 pelo `nome`, nenhuma sem.
- **O passado dos honorários**: 34 com a provisão (o par e o dia do contador), 30 sem passado (a empresa nova, ou a que
  o passado não provisionava nem pagava direto), 4 sem lançamento no período (sem arquivo nenhum). Nenhuma com a
  despesa paga direto no passado.
- **A conferência com o passado (1.1)**: bateu em metade ou mais em **30**; em menos da metade em **4** (ficaram os
  honorários do padrão de 07/12, com a decisão e a contagem); nenhuma sem mês comparável; nenhuma em que o Domínio
  tivesse e o Conta Azul não ("a ligação não fecha"); as 30 sem passado não têm o que comparar.
- **Os honorários dos arquivos**: **45 pelo Conta Azul**, 4 do padrão e 19 sem honorários (14 sem passado e sem a
  conta única de despesa com "honor" no plano, que pedem decisão; 4 sem lançamento no período; 1 ligada pelo Conta
  Azul em que nenhuma linha entrou).
- **As linhas**: 839 lançamentos de honorários, contra 423 do padrão em 07/12 — **773 pelo Conta Azul** (287
  provisões, 234 pagamentos, 134 despesas sem provisão na empresa sem passado, 11 adicionais, 84 extras e 23 provisões
  do adicional e dos extras, nas 10 empresas cujo passado os provisionava) e **66 do padrão**, nas 4 que voltaram pra
  ele. Nenhum pagamento com juro ou multa.
- **O que não entrou**: 2 parcelas perdidas (decisão); não lançado — 36 pagamentos de serviço pessoal do sócio (o
  IRPF, a declaração ou o MEI dele: decisão; 1 deles é o extra da empresa do teste, lido do arquivo de `teste\`), 99
  repasses, 6 outros e 1 renegociação, todos pagamentos (nenhuma parcela desses tipos em aberto nos meses abertos); **65 linhas que o Domínio já
  tinha** (o par, o mês e o valor); 2 pagamentos de honorário de mês fechado que o a pagar não cobria (decisão); 95
  pagamentos feitos num mês fechado, no jeito sem provisão (despesa do passado); 20 itens nos meses sem nada no Domínio
  (com o aviso de que o mês pode ter tido movimento). Nenhum pagamento adiantado de depois do período, nenhum sem a
  conta de juros.
- **Marcados e contados**: 21 linhas cujo par o Domínio já tem no mês com outro valor (entraram, marcadas "conferir");
  7 meses em aberto no Conta Azul; 57 meses pagos depois do período (ficam a pagar, como deve ser); 10 meses abertos
  sem a mensalidade; 1 mês com duas mensalidades; 50 mensalidades com a competência recuada (a do mês do vencimento);
  nenhuma parcela com os pagamentos que não somam o pago; nenhum mês com a despesa de honorários paga direto já no
  Domínio.
- **As linhas "conferir"**: de todos os arquivos, **2.514 em 07/12 → 2.323 agora** (2.514 − 423 do padrão de 07/12 +
  232 de agora). Das 232 de honorários, 166 são do Conta Azul (a ligação pelo nome sem mês comparável, a conta tirada
  do plano na empresa sem passado, o outro valor no Domínio e o resto do 1.2) e 66 do padrão das 4 que voltaram
  ("conferir o valor"). **As decisões**: 83 → 135, as 52 a mais, uma por empresa: o serviço pessoal do sócio pago
  (29), a conta de despesa da empresa sem passado (14), a ligação que não fecha com o passado (4), o pagamento de mês
  fechado sem o saldo (2), o mês sem a mensalidade (1), as parcelas perdidas (1) e o caixa negativo (1, abaixo).
- **O caixa negativo em algum dia**: 17 empresas em 07/12 → **18** agora. Numa empresa sem passado, os pagamentos dos
  honorários pelo caixa, que em 07/12 não entravam, deixam o caixa negativo; a decisão do caixa negativo diz o que
  falta.
- **A empresa do teste**: 12 de 12 provisões, 12 de 12 pagamentos e 1 de 1 adicional iguais aos de `teste\` (o par,
  o dia, o valor e o histórico); 1 de 2 extras (o outro, o serviço pessoal do sócio, não vem: seção 2).
- **O tempo**: o pedido à função, 4,8 s (medido numa segunda chamada, que não regravou o `honorarios.json`); as 68
  refeitas, 16 s no total (sem o Domínio: as saídas de 07/12 no PC).
