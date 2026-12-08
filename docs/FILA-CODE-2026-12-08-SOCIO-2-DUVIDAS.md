# Dúvidas e números — fila de 08/12/2026 do sócio, a 2ª · branch `fila-08-12-socio-2`

> Só totais de todas as empresas juntas. Nenhuma empresa, valor, dia ou arquivo: tudo isso fica no PC, em
> `C:\ponte-dominio\fechamento\`. O Domínio não foi aberto (as saídas de 07/12 e o `honorarios.json` de 08/12, sem o
> `--pedir`), nada foi gravado no Domínio e nada foi importado.

## 1. O que foi feito
- **A conta diversa das despesas administrativas** (o "Pode" do Samuel, às 9h45): no `gerar_socio`, só quando a regra
  de antes não acha a conta e há candidatas, a despesa "divers" do grupo 32204 do plano modelo
  (`GRUPO_ADMINISTRATIVAS`), quando é a única do grupo ou a única do grupo com lançamento, fora do plano de outra
  estrutura. A linha é a de antes (o `lancar`, o histórico, a regra, o `socio.csv`), sem marca nova; o relatório diz de
  onde veio a conta ("das N despesas com "divers" na descrição, a única do grupo das despesas administrativas", ou
  "…, a única com lançamento no grupo das despesas administrativas"). Sem a conta, a decisão fica com o texto de antes.
- **O texto do 1.2.8**: na decisão dos honorários sem o passado, cada candidata com o código da conta no plano da
  empresa na frente, com o "— com lançamento", separadas por "; ". Só o texto: a regra do 1.2.8 não mudou.

## 2. Os números
| | antes | agora |
|---|---|---|
| empresas com o `socio.csv` | 7 | 13 |
| lançamentos no `socio.csv` | 10 | 17 |
| pagamentos do sócio: entraram | 10 | 17 |
| não entraram: mais de uma conta, sem a escolha | 25 | 18 |
| não entraram: mês fechado (do passado) | 37 | 37 |
| não entraram: mês sem nada no Domínio | 1 | 1 |
| não entraram: sem a conta / em dobro com o Domínio | 0 / 0 | 0 / 0 |
| as decisões | 127 | 121 |
| empresas que pedem a conta do sócio | 21 | 15 |
| empresas com o caixa negativo em algum dia | 18 | 18 |
| linhas "conferir" de todos os arquivos | 2.325 | 2.325 |

- Das 21 empresas que pediam a conta: 6 com ela agora (3 com a única "divers" do grupo das despesas administrativas e
  3 com a única com lançamento nele), como o DUVIDAS do sócio previa; as 15 seguem pedindo a escolha de quem cuida da
  contabilidade. As linhas novas não têm "conferir".
- **A conferência do item 3**: dos `.csv` das 68, **182 de 182 iguais byte a byte** à cópia de `antes-0812-2` (os 175
  `arquivo.csv` e `se-nao-…` e os 7 `socio.csv` das empresas que já tinham); nenhum sumiu, e os 6 novos são todos
  `socio.csv` de empresas que não tinham. **A empresa do teste**: igual (o `socio.csv` dela é um dos 7 iguais, com a
  linha do extra marcado "conferir" no teste; as provisões, os pagamentos e o adicional dos honorários iguais ao teste).
- **O 1.2.8**: das 14 empresas que pedem a conta dos honorários, 13 têm 2 candidatas, agora cada uma com o código; 1
  não tem nenhuma.
- **O teste da ponte**: "Tudo certo." antes e depois. **O tempo**: as 68, uns 30 s.

## 3. O plano de outra estrutura
- **Como o script reconhece** (`Dados.outra_estrutura()`, pelas contas com lançamento da empresa): a metade ou mais
  delas num grupo de 5 dígitos que o plano modelo não tem, **ou** o grupo 3 (os custos e as despesas, no modelo) com a
  maior parte de natureza credora (o plano invertido da fila de 05/11). A natureza é a que o Domínio grava
  (`ctnatureza_conta`), sem a inversão das retificadoras: ela vem do grupo de 1 dígito, e no plano invertido as
  deduções da receita, que são retificadoras, também são do grupo credor. Nas 68, o primeiro jeito separa 4 planos — o
  seguinte tem 26% das contas fora do modelo, um corte limpo — e o segundo, 3 (nos outros, as contas com lançamento do
  grupo 3 são todas devedoras); 2 caem nos dois, e o total é 5, o número que a fila de 11/11 contou (no recorte dela,
  de 75 empresas).
- **Quantas das 21**: nenhuma. Entre elas, a maior parte de contas fora do modelo é 26%, e nenhuma tem o grupo 3
  credor: qualquer corte entre 27% e 50% daria o mesmo. Nenhuma das 5 com o plano de outra estrutura tem pagamento
  do sócio nos meses abertos: nada muda nelas. (O `--honorarios --resumo` conta 3 delas, as que têm 2 ou mais despesas
  "divers" sem a escolha pela regra de antes.)

## 4. As escolhas (na dúvida, a que muda menos)
0. **A revisão independente** (dois revisores e um verificador por achado, sobre o diff): 3 achados confirmados e
   consertados, nenhum de privacidade. (a) O teste do plano invertido usava o lado da conta, que inverte as
   retificadoras: no plano invertido, as deduções da receita contariam como devedoras, e no modelo, a dedução dos custos
   como credora. Passou pra natureza crua do Domínio; nas 68 seguem 5 planos de outra estrutura, nenhuma das 21. (b) O
   rótulo do resumo prometia contar mais do que conta: agora diz o que conta. (c) Um comentário do código tinha ido pra
   linha errada. Depois dos consertos, as 68 foram refeitas: os mesmos 182 `.csv` iguais byte a byte, os mesmos 6
   `socio.csv` novos e os mesmos números da seção 2.
1. O grupo das despesas administrativas só entra quando a regra de antes não acha a conta: as 7 que já tinham o
   `socio.csv` ficam com a mesma conta e as mesmas linhas, em qualquer plano.
2. Sem o plano modelo no PC (o `modelo_grupos.txt`), todo plano conta como de outra estrutura, e a decisão fica.
3. A decisão das 15 segue com o texto de antes, como a fila manda (as candidatas com o código da conta, da fila
   anterior).
