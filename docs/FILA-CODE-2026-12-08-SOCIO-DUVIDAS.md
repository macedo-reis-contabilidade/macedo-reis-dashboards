# Dúvidas e números — fila de 08/12/2026 do sócio · branch `fila-08-12-socio`

> Só totais de todas as empresas juntas. Nenhuma empresa, valor, dia ou arquivo: tudo isso fica no PC, em
> `C:\ponte-dominio\fechamento\`. O Domínio não foi aberto (as saídas de 07/12 e o `honorarios.json` de 08/12, sem o
> `--pedir`), nada foi gravado no Domínio e nada foi importado.

## 1. O que foi feito
- **O serviço pessoal do sócio** (a decisão do Samuel de 08/12, às 8h07): o pagamento ao escritório que a empresa fez
  do IRPF, da declaração ou do MEI do sócio entra como **a despesa diversa contra o caixa, no dia e no valor pagos**,
  no `socio.csv` (e no `socio-leiaute.txt`). O histórico é `SERVICO PESSOAL DO SOCIO PAGO PELA EMPRESA`, e a regra,
  "o serviço pessoal do sócio pago pela empresa, como despesa diversa (decisão do Samuel, 08/12/2026)". Do jeito do
  extra sem provisão: só o pagamento num mês aberto (o de mês fechado é do passado), fora o mês sem nada no Domínio
  (contado nos pulados), a parcela com estorno como no extra e nunca a parcela perdida. O extra da empresa do teste
  marcado "conferir" lá entra junto.
- **O `arquivo.csv` não muda**: o serviço pessoal é gerado por último (`gerar_socio`, depois de todos os outros), com
  contadores e arquivo próprios, sem mexer no que os honorários marcam. O `socio.csv` entra em todo lugar que junta o
  `arquivo.csv` e os `se-nao-…` (`Empresa.arquivos()`): a ordem das linhas, a trava do mês fechado, os saldos e a
  conferência, o caixa negativo, o relatório, o resumo, o índice e o `--estrutura` (que esconde as linhas, como as dos
  honorários). O `--leiaute` já pegava todo `.csv` da pasta.
- **O objetivo do Samuel** ("produtividade e só o crucial"): no índice, o parágrafo logo depois da lista do alto; no
  relatório de cada empresa, a linha no fim do "Por onde começar", e o passo da importação diz o `socio-leiaute.txt`
  quando ele existe.

## 2. Os números
- **O `socio.csv`**: 7 empresas, 10 lançamentos. 2 deles saem com "conferir": a marca da empresa sem o passado de
  honorários ("o par saiu do plano de contas"), que vale em toda linha dos honorários dela.
- **Os pagamentos do serviço pessoal do sócio** (de todas): 73 — entraram 10; não entraram: **mês fechado** (do
  passado) 37, **mais de uma conta** 25, **mês sem nada** no Domínio 1, **sem a conta** 0, **em dobro** com o Domínio 0
  (e depois do período, 0). Os 36 da seção 4 do DUVIDAS de 08/12 eram os dos meses abertos (10 + 25 + 1); os 37 de mês
  fechado já não entravam lá. Das 29 empresas daquela seção: 7 com o `socio.csv`, 21 pedindo a conta e a que sobra com
  o pagamento num mês sem nada no Domínio.
- **As decisões**: 135 → **127** (saiu a do serviço pessoal pago, em 29 empresas; entrou a da conta diversa, em 21).
- **O caixa negativo** em algum dia: 18 → **18** empresas.
- **As linhas "conferir"** de todos os arquivos: 2.323 → 2.325 (as 2 do `socio.csv`).
- **A conferência do item 3**: dos `.csv` das 68 (o `arquivo.csv` e os `se-nao-…`), **175 de 175 iguais byte a byte**
  à cópia de `antes-0812`; nenhum sumiu e nenhum apareceu além do `socio.csv`. A empresa do teste: as provisões, os
  pagamentos e o adicional dos honorários seguem iguais ao teste, e o resto da comparação é o de 08/12 (o `arquivo.csv`
  é o mesmo); o extra marcado "conferir" no teste está no `socio.csv` daqui, no dia e no valor de lá.
- **O teste da ponte**: "Tudo certo." antes e depois. **O tempo**: as 68, uns 30 s.

## 3. As escolhas (na dúvida, a que muda menos)
1. **A conta diversa**: nenhuma das 34 empresas com algum pagamento do sócio tem uma despesa "divers" só. O plano
   modelo marca "divers" em várias contas de grupos diferentes (as despesas administrativas, os impostos e taxas, os
   gastos gerais, as outras despesas operacionais, as despesas com pessoal, as financeiras), e as 21 que pedem decisão
   têm de 3 a 7 cada. Pela regra da fila, só entra quando uma delas é a **única com lançamento** (as 7). Nas 21: nenhuma
   com lançamento em 5, duas ou mais em 16.
2. **O código da conta na decisão**: o 1.2.8 lista as candidatas só pelo grupo e o título do plano modelo, e aqui
   várias caem no mesmo grupo (em 18 das 21, mais de uma no das despesas administrativas): pelo título, quem cuida da
   contabilidade não saberia qual é qual. A decisão do serviço pessoal passou a trazer, na frente de cada candidata, o
   código dela no plano da empresa (só no relatório do PC), separadas por ";" (um dos títulos tem vírgula). O texto do
   1.2.8 ficou como estava (a fila deixa aquela regra pro Samuel); a mesma troca lá ajudaria, se ele quiser.
3. **A prova não muda**: ela repete os pares do passado contra o que o contador lançou; o serviço pessoal não tem par
   no passado (a regra é nova), então fica fora dela.
4. **O juro**: nenhum pagamento do sócio com juro ou multa. Com um, e sem a conta de juros, entraria o principal e o
   juro pediria decisão, como nos honorários. Nenhuma parcela do sócio com os pagamentos que não somam o pago, nem em
   aberto nos meses abertos.
5. **A revisão independente** (dois revisores e um verificador por achado, sobre o diff): 4 achados de correção
   confirmados e consertados, nenhum de privacidade. (a) A linha do objetivo ia antes das marcas, que também são do "Por
   onde começar" (a data de fechamento e o zeramento travam a importação): passou pra depois delas. (b) O pagamento do
   sócio num mês sem nada não avisava que o mês teve movimento: agora avisa, fora o mês que o aviso dos honorários já
   diz (é o caso da única empresa com um pagamento assim). (c) O pagamento de serviço pessoal de parcela perdida (que
   nunca entra) tinha perdido a decisão que pedia antes: voltou a pedir, com a situação certa no relatório (nenhum caso
   hoje). (d) O texto do quadro dos saldos passou a dizer o `socio.csv`. Depois dos consertos, a conferência do item 3
   foi refeita: os mesmos 175 `.csv` iguais byte a byte e os mesmos números da seção 2.

### Pro Samuel decidir
1. **Uma regra mais estreita pra conta**: a despesa "divers" só do grupo das despesas administrativas (32204 no plano
   modelo) resolveria 6 das 21 (a única "divers" no grupo, ou a única com lançamento nele). As outras 15 precisam do
   nome da conta, que não sai do Domínio (a consulta do plano de 07/12 só traz a marca): quem cuida da contabilidade
   escolhe, pelo relatório de cada uma.
