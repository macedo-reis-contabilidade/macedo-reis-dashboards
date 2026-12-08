# Dúvidas e números — a fila de 08/12/2026 (os honorários pelo Conta Azul)

> Só totais de todas as empresas juntas. Nenhuma empresa por nome, código ou CNPJ, e nenhum valor, dia ou contagem
> por empresa. O `honorarios.json`, os arquivos e os relatórios ficam só no PC, em
> `C:\ponte-dominio\fechamento\contabilidades\`. Nada foi importado nem lançado no Domínio, e a ponte não mudou.
>
> **Ponto de controle (item 2.3):** até aqui, 5 das 68 refeitas (a empresa do teste e as quatro do item 2.2). Os
> totais de todas entram no fim (a seção 4).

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
  marcado "conferir" no teste (no Conta Azul, no nome de outra pessoa) não vem, como a fila previa, e foi pra "pede
  decisão" junto com a declaração de MEI do sócio (o serviço pessoal do sócio, a retirada se foi a empresa que pagou).
- **O conserto antes de seguir** (a fila, 2.1: "outra diferença: conserte antes de seguir"): na primeira rodada, 2
  provisões e 2 pagamentos diferiam pelo mês. No Conta Azul, metade das mensalidades da empresa do teste tem a
  competência no **próprio mês do vencimento** (os contratos de antes), e a outra metade no mês anterior a ele, como
  quase todas as mensalidades do escritório. A fila de 24/11 leu o honorário de um mês como o que vence no seguinte. O
  script passou a tratar a mensalidade com a competência no mês do vencimento como a do **mês antes** (só a
  mensalidade; o adicional e os extras ficam com a competência que têm). Com isso, tudo bateu. Nas 68: das mensalidades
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
   decisão", como a fila manda, dizendo qual delas tem lançamento (sem escolher por ela).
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
privacidade apontou; desde então, a tela do `--honorarios` diz só "empresa N de M: feita", a escolha das quatro mostra
só as posições juntas (qual é qual fica num arquivo do PC), o `--estrutura` não mostra os honorários e o resumo, com a
fila incompleta, não mostra nada que descreva o pagamento.

## 4. Os totais
**(no fim, com as 68)**
