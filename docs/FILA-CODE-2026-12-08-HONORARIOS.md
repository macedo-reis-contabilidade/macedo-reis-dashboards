# Fila do Claude Code — 08/12/2026 · os honorários das contabilidades pelo Conta Azul: a provisão e o pagamento no dia e no valor de verdade · branch `fila-08-12-honorarios`

> **Para o Code do PC do escritório.** **Esta fila vem depois da de 07/12** (`docs/FILA-CODE-2026-12-07-CONTABILIDADES.md`):
> **comece só quando o registro dela disser que o índice foi feito** (o item 3 de lá). Se ela ainda não terminou, siga
> a de 07/12 e deixe esta pro plantão seguinte. **Leia as duas inteiras antes de começar**, e o item 4 da fila de 24/11
> (`docs/FILA-CODE-2026-11-24-TESTE-FINAL.md`), que é o modelo dos honorários.
> Faça os itens **inteiros, sem parar pra perguntar**. Na dúvida, a opção que **muda menos**, anotada em
> `docs/FILA-CODE-2026-12-08-HONORARIOS-DUVIDAS.md`. Pode ocupar mais de um plantão: pare entre uma empresa e outra,
> anote onde parou, commit e `git push origin fila-08-12-honorarios`. **Nunca** push em `main` nem merge pra ela.
> **Esta fila não muda a ponte, não grava nada no Domínio e não importa nada.**

## O que é
- Na fila de 07/12, os honorários saíram do padrão de cada empresa, marcados "conferir o valor: o Claude manda os do
  Conta Azul". **Agora o sistema manda** (a função `ponte`, publicada em 07/12 às 23h44):
  `{versao: 1, tipo: 'contabil', pedir: 'honorarios', ate}` → `{ate, vencimentos: {de, ate}, espelho_desde,
  conta_azul_lido_em, resumo, empresas: [{codigos, como, parcelas}]}`. As mesmas empresas da lista dos meses, cada uma
  com as parcelas de receita do Conta Azul do escritório:
  - `parcelas`: `{tipo, competencia, vencimento, total, pago, aberto, situacao, pagamentos: [{dia, valor, juros, multa,
    desconto}]}`, pelo vencimento, de 12/2024 até o fim do segundo mês depois do `ate`. `tipo`: `mensal` (a
    mensalidade), `adicional` (o honorário adicional anual), `extra` (serviços extras, consultoria), `renegociacao`,
    `pessoal` (o IRPF e o MEI do sócio), `repasse` (o que o escritório pagou pelo cliente e cobrou dele) ou `outro`.
    `situacao`: `pago`, `parcial`, `aberto`, `atrasado`, `perdido` (o escritório desistiu de receber). `pagamentos`:
    cada pagamento, com o dia; o pago acima do total é juro e multa, e o abaixo dele, desconto que o escritório deu.
  - `como`: como a empresa foi ligada à pessoa do Conta Azul — `id` (a do adicional anual que o sistema lançou, pelo
    CNPJ dela: certa), `nome` (pela razão social ou o fantasia, só quando não havia outra que casasse; na empresa que ficava sem nenhuma, também
    pelo documento que o nome da pessoa traz ou pelo nome da empresa inteiro dentro do dela: quase certa),
    `ambigua` ou nulo (nada veio: a empresa segue com os honorários do padrão, como em 07/12).
  - `espelho_desde`: **12/2024**. O espelho do Conta Azul está inteiro desde essa competência; antes dela, o que falta
    não quer dizer nada.
  - Em 08/12, pelo sistema: das 89 empresas que a contabilidade faz, 64 ligadas pelo `id`, 23 pelo `nome` e 2 sem (em
    07/12 eram 21 pelo `nome` e 4 sem: a função passou a ligar também pelo documento e pelo nome dentro do da pessoa).
- **Só a parte dos honorários é refeita**: as linhas do item 1.3.4 da fila de 07/12 (as do padrão) saem e entram as
  do Conta Azul; o resto dos arquivos fica como está, e o que depende dos honorários é refeito (os saldos, a prova,
  o leiaute, o relatório e o índice).

## Regras
- **Todas as da fila de 07/12**, sem exceção: nenhuma empresa com nome, código ou CNPJ no repositório, no registro, no
  DUVIDAS, no commit ou na conversa (a empresa é a posição dela na lista); todo valor, dia de pagamento e arquivo
  **só no PC**, em `C:\ponte-dominio\fechamento\contabilidades\`; o script abre a conexão uma vez, com a mesma trava,
  e não chama o `dominio sql`; não abra o `C:\ponte-dominio\config.ini` nem os `.pfx`; nunca em mês fechado; não rode
  nada entre 6h50 e 7h20, nem entre 8h20 e 9h00.
- **O pedido**: o script chama a função com a configuração da ponte (`config.carregar()`, como o `--lista` de 07/12),
  com o `ate` do `lista.json` (o mesmo período), sem mostrar nada dela; grava a resposta em
  `C:\ponte-dominio\fechamento\contabilidades\honorarios.json` e mostra só o `resumo` (as empresas por `como` e as
  parcelas por `tipo`). A função recusou ou não respondeu: **pare**, registro e push, com o HTTP e a mensagem dela.
- **O `honorarios.json` é o financeiro do escritório**: nunca na tela, no repositório ou na conversa, nem um valor, um
  dia ou uma contagem por empresa. No DUVIDAS, só os totais de todas juntas.
- Código: só `ponte/rascunhos/contabilidades.py` (a parte nova numa função própria, chamada pelo `--honorarios`) e os
  dois arquivos desta fila. Não mexa em `ponte/consultas/`, `ponte/*.py`, `supabase/`, nas telas nem nos testes.
- Commits em pt-BR.

## Antes de começar
```
git fetch origin --prune
git checkout -b fila-08-12-honorarios origin/fila-07-12-contabilidades
git checkout origin/main -- docs/FILA-CODE-2026-12-08-HONORARIOS.md
py -3 tests/ponte.test.py
```
O ramo de 07/12 nasceu antes desta fila: a terceira linha traz este arquivo pra ele (é nele que fica o registro). O
teste da ponte tem de terminar em "Tudo certo.". Depois, `py -3 ponte/rascunhos/contabilidades.py --honorarios
--pedir` (só o pedido e o resumo). O resumo tem de dar perto de 89 empresas, com umas 64 pelo `id` e 23 pelo `nome`
(anote a diferença e siga).

## 1. Os honorários de cada empresa (`--honorarios`)
Pra cada empresa da lista com `como` = `id` ou `nome`, nos meses abertos dela (os do `lista.json`):

### 1.1 A conferência com o passado (antes de usar)
Nos meses da referência (os 12 antes do primeiro mês aberto) **a partir de 12/2024**, compare a provisão dos honorários
que o Domínio tem (o par do passado, mês a mês) com o valor do honorário do mês no Conta Azul (o 1.2.1). Conte os
meses comparáveis e os que batem (até R$ 1,00).
- **Bate em metade ou mais** (ou a empresa não tem honorários no passado, ou nenhum mês comparável): use o Conta Azul.
- **Bate em menos da metade**: **não use** o Conta Azul nessa empresa (a ligação ou o passado não fecham): ela fica com
  os honorários do padrão, como em 07/12, e vai pra "pede decisão" com a contagem.
- **Ligada pelo `nome` e sem mês comparável**: use, com todas as linhas de honorários marcadas "conferir: a empresa foi
  ligada ao Conta Azul pelo nome".

### 1.2 As linhas, como no item 4 da fila de 24/11
1. **O honorário do mês** (a parcela `mensal` de cada competência aberta; duas na mesma competência, a soma, marcada
   "conferir: duas mensalidades no mês"): o `total`; **paga com desconto** (situação `pago` e o pago abaixo do total),
   o pago (o escritório deu a diferença: o honorário daquele mês é o que foi pago, como num dos meses do teste); paga com
   juro ou multa (o pago acima do total), o total.
2. **A provisão**: em cada mês aberto, o honorário do mês, no par e no dia que o passado usava (o dia 30 no teste; em
   fevereiro, o último dia). O pagamento que vem antes do dia da provisão (pago adiantado): a provisão no dia do
   pagamento, antes dele.
3. **O pagamento**: cada pagamento das parcelas `mensal`, no dia dele, dentro dos meses abertos, no par do passado (o a
   pagar a débito e o caixa a crédito). O pago acima do total vai numa partida múltipla, como as guias: a perna dos
   juros na conta de juros que a empresa usou no passado (sem ela, a analítica de despesas financeiras com "juros" na
   descrição, dentro do filtro; sem nenhuma, "pede decisão"). O pagamento da provisão de um mês fechado (o primeiro
   mês aberto paga o honorário do último fechado, como o primeiro pagamento do teste) só entra quando o saldo do a pagar no fim
   do último mês fechado cobre o valor; senão, "pede decisão". O pagamento num mês fechado de uma provisão de mês aberto
   segue a regra de 07/12 (o último dia do primeiro mês aberto depois dele, dizendo o dia no histórico). O pagamento
   depois do `ate` não entra: o honorário fica a pagar (é o certo).
4. **O que ficou em aberto** (`parcial`, `aberto`, `atrasado`): a provisão entra, o pagamento só do que foi pago; o
   resto fica a pagar. No relatório, quantos meses ficaram em aberto no Conta Azul.
5. **A parcela `perdida`**: nada entra; vai pra "pede decisão" (o mês e o valor, só no relatório).
6. **O adicional** e os **extras**: a despesa de honorários contra o caixa, no dia do pagamento, sem provisão (como o
   adicional de 2025 e os serviços extras do teste), a não ser que o passado os provisionasse: aí, como o passado. Só
   os pagos dentro dos meses abertos.
7. **`renegociacao`, `pessoal`, `repasse` e `outro`**: nada entra. No relatório, uma lista "não lançado", com o tipo, o
   mês e o valor; o `pessoal` pago pela empresa (o IRPF ou o MEI do sócio) vai pra "pede decisão", como a declaração
   de MEI do teste (a retirada do sócio).
8. **A empresa sem passado de honorários** (a nova, ou a que o passado não provisionava): a despesa de honorários
   contra o caixa no dia de cada pagamento, sem provisão, na conta de despesa com "honor" na descrição (uma só, dentro
   do filtro), marcada "conferir: sem o passado, o par saiu do plano de contas"; nenhuma ou mais de uma: "pede
   decisão".
9. **Nada em dobro**: a linha cujo par, mês e valor (até R$ 1,00) o Domínio já tem num mês aberto não entra (o contador
   pode ter lançado), com a contagem no relatório.
- Os históricos, como no teste: "HONORARIOS CONTABEIS REF MM/AAAA", "PAGAMENTO HONORARIOS CONTABEIS REF MM/AAAA",
  "HONORARIO ADICIONAL ANUAL AAAA" e "SERVICOS CONTABEIS EXTRAS". A coluna `fonte_do_valor` diz "Conta Azul", e a
  marca "conferir o valor: o Claude manda os do Conta Azul" sai.

### 1.3 Refaça o que depende
Os saldos do 1.4 da fila de 07/12 (o caixa nunca negativo, nem num dia; os honorários a pagar no fim de cada mês, em
quantidade de meses em aberto), a prova, o nada em dobro, o leiaute, o `relatorio.html` (uma seção nova, "Os honorários
pelo Conta Azul": como a empresa foi ligada, a conferência com o passado, as linhas, o que ficou em aberto, o que não
foi lançado e o Conta Azul lido em que dia e hora — o `conta_azul_lido_em`) e o índice (uma coluna: "Conta Azul",
"padrão" ou "sem honorários", e as linhas "conferir" de novo contadas).

## 2. A ordem
1. **A empresa do teste**, numa pasta à parte: os honorários do script têm de bater com os do teste (as 12 provisões, os
   12 pagamentos e o adicional de 2025) pelo par, o dia e o valor — os arquivos do teste estão em
   `C:\ponte-dominio\fechamento\teste\`, não em `teste\final\`, como a fila de 07/12 achou. Os 2 serviços extras podem sair diferentes:
   o marcado "conferir" no teste (o do nome de outra pessoa) **não vem, e está certo**: o Claude conferiu a venda no
   Conta Azul em 07/12 e o serviço foi a extinção da empresa individual do sócio, não um serviço da empresa. Ele vai
   pra "pede decisão" junto com a declaração de MEI do sócio (a retirada do sócio, se foi a empresa que pagou), e os
   arquivos da empresa do teste pra importar passam a ser os desta fila: **o índice aponta pra eles, não mais pros de
   `teste\`**, e a nota "não importe estes" sai da linha dela no índice e do começo do relatório dela. Outra
   diferença: conserte antes de seguir.
2. **Quatro empresas** de jeitos diferentes (uma pelo `id` com passado, uma pelo `nome`, uma com parcela em aberto, uma
   sem passado de honorários) e a **revisão independente** delas (a privacidade, o cumprimento da fila e a lógica, sem
   os dados do PC, como em 07/12).
3. Commit e push do script e de um DUVIDAS parcial (só contagens): o ponto de controle.
4. **As outras**, na ordem da lista; erro numa empresa: anote a posição e o porquê, sem dado, e siga.
5. O índice refeito.

## 3. DUVIDAS, registro e push
1. O `docs/FILA-CODE-2026-12-08-HONORARIOS-DUVIDAS.md`, **só com totais de todas as empresas juntas**: quantas pelo
   `id`, pelo `nome` e sem; a conferência com o passado (em quantas bateu em metade ou mais, em quantas não, em quantas
   não havia mês comparável); as linhas (provisões, pagamentos, com juros, adicionais, extras, sem provisão); o que não
   entrou (perdidas, não lançadas por tipo, em dobro, os pagamentos de mês fechado que o saldo não cobria); as linhas
   "conferir" antes e depois (as de 07/12 contra as de agora); a comparação com a empresa do teste; o tempo.
2. O registro preenchido, `py -3 tests/ponte.test.py` verde, commit e `git push origin fila-08-12-honorarios`.

## Registro de progresso
| Data | Item | Situação / observação |
|---|---|---|
| 08/12/2026 | Antes | O registro da fila de 07/12 diz que o índice foi feito (item 3). O ramo saiu de `origin/fila-07-12-contabilidades`, com este arquivo trazido da `main`. `py -3 tests/ponte.test.py`: "Tudo certo.". |
| 08/12/2026 | Antes | `--honorarios --pedir` às 03h25: o resumo deu 89 empresas, 64 pelo `id`, 23 pelo `nome` e 2 sem, como a fila esperava. O `honorarios.json` fica só no PC. Das 68 desta fila, todas ligadas (52 pelo `id`, 16 pelo `nome`). |
| 08/12/2026 | 2.1 | A empresa do teste bate inteira com `teste\` (12 provisões, 12 pagamentos e o adicional de 2025, pelo par, o dia, o valor e o histórico). Antes do conserto, parte das linhas diferia pelo mês: a mensalidade com a competência no mês do próprio vencimento (os contratos de antes) passou a ser tratada como do mês antes, como a fila de 24/11 leu (DUVIDAS, seção 2). O extra marcado "conferir" não vem e foi pra decisão com o serviço pessoal do sócio. A nota "não importe estes" saiu do relatório e do índice dela. |
| 08/12/2026 | 2.2 | As quatro de jeitos diferentes (as posições ficam no PC, em `escolha-honorarios.json`). A revisão independente: três leitores sem os dados do PC (privacidade, cumprimento da fila e lógica), 22 pontos, cada um conferido por um segundo revisor: 12 confirmados, 10 em parte e 1 derrubado, tratados (DUVIDAS, seção 3). Um deslize de privacidade na conversa (contagens por posição), registrado no DUVIDAS; nada foi pro repositório. As cinco refeitas com o código corrigido; a do teste segue batendo inteira. |
| 08/12/2026 | 2.3 | O ponto de controle: o script e o DUVIDAS parcial (só contagens de todas juntas). Faltam as outras 63 (item 2.4) e o índice (2.5). |
| 08/12/2026 | Conferência | Pelo Claude da sessão do Samuel, às 04h19: o ponto de controle revisado e publicado na `main` (o registro, o DUVIDAS parcial e o script). Só totais de todas as empresas juntas; nenhuma empresa, código, CNPJ, valor, dia ou contagem por empresa; o código sem dado de empresa e sem abrir o `config.ini`. O resumo do pedido bate com o da função (89 empresas: 64 pelo `id`, 23 pelo `nome`, 2 sem, fora das 68). |
| 08/12/2026 | 2.4 | As outras 63, na ordem da lista (`--honorarios --todas`, às 04h18; as 68 refeitas em 16 s, sem abrir o Domínio): nenhum erro. A empresa do teste segue batendo inteira. 45 pelo Conta Azul, 4 de volta pro padrão (bateram em menos da metade dos meses com o passado) e 19 sem honorários (14 sem passado e sem a conta única com "honor", que pedem decisão; 4 sem lançamento no período; 1 sem nenhuma linha). Os totais no DUVIDAS, seção 4. |
| 08/12/2026 | 2.5 | O índice refeito: a coluna "honorários" (Conta Azul, padrão ou sem honorários), as linhas "conferir" contadas de novo, a empresa do teste com os arquivos da pasta dela (sem o "não importe estes") e, no rodar de novo depois das rotinas, os honorários seguindo pelo Conta Azul (o `honorarios.json` do mesmo período). |
| 08/12/2026 | 3 | O DUVIDAS com os totais de todas juntas (as linhas "conferir" 2.514 → 2.323, as decisões 83 → 135, o caixa negativo 17 → 18 empresas), `py -3 tests/ponte.test.py` com "Tudo certo.", o commit e o push. Nada foi importado nem lançado no Domínio, e a ponte não mudou. |
| 08/12/2026 | Conferência | Pelo Claude da sessão do Samuel, às 04h32: a versão final revisada e publicada na `main` (o registro, o DUVIDAS com os totais e o script). Só totais de todas as empresas juntas; nenhuma empresa, código, CNPJ, valor, dia ou contagem por empresa. As 68 com os honorários: 45 pelo Conta Azul, 4 de volta ao padrão e 19 sem (14 pedem a conta da despesa). As decisões passaram de 83 pra 135; as mais repetidas, o serviço pessoal do sócio pago pela empresa (29) e a conta de honorários da empresa sem passado (14), cabem numa regra cada. |
