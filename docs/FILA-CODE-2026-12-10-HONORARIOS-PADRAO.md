# Fila do Claude Code — 10/12/2026 · a conta de honorários do padrão nas 14 empresas sem o passado · branch `fila-10-12-honorarios-padrao`

> **Para o Code do PC do escritório.** Esta fila vem depois das de 07/12 (as contabilidades), de 08/12 (os
> honorários, o sócio e o sócio 2) e da de 10/12 do grupo 3, todas feitas e publicadas. **Leia as de 07/12 e de 08/12
> antes**: esta só muda um pedaço do que elas fizeram, nas 14 empresas que pedem a conta dos honorários.
> Faça os itens **inteiros, sem parar pra perguntar**. Na dúvida, a opção que **muda menos**, anotada em
> `docs/FILA-CODE-2026-12-10-HONORARIOS-PADRAO-DUVIDAS.md`. Commit e `git push origin fila-10-12-honorarios-padrao`.
> **Nunca** push em `main` nem merge pra ela.
> **Esta fila não muda a ponte, não grava nada no Domínio e não importa nada.** O Domínio só é aberto no item 1.4, pra
> ler o nome de duas contas do plano.

## O que é
- **A decisão do Samuel** (10/12/2026, às 9h07), sobre as 14 empresas sem o passado dos honorários e sem uma conta
  única de despesa com "honor" na descrição (a seção 4 do DUVIDAS de 08/12: 13 com duas candidatas e 1 sem nenhuma):
  *"a conta deve ser a que for padrão às outras contabilidades, consegue consultar?"*. O padrão que as filas de 07 e
  08/12 viram nas empresas com o passado: a despesa no grupo das despesas administrativas (32204 do plano modelo),
  provisionada no mês contra o grupo 21501, e o pagamento pelo caixa.
- **O que muda:** essas 14 passam a ter os honorários do Conta Azul como as empresas com a provisão no passado (o item
  1 da fila de 08/12, no modo da provisão): a provisão de cada mês aberto, no dia do padrão, e o pagamento pelo caixa,
  no dia e no valor pagos. Na conta e no par do padrão, num arquivo à parte, o `honorarios.csv`, como o `socio.csv`.
  O `arquivo.csv` e os outros `.csv` de todas as empresas não mudam.
- **O Samuel quer saber qual é a conta:** o DUVIDAS diz a classificação e o nome das duas contas do padrão (a despesa e
  o a pagar). É a estrutura do plano de contas, não dado de empresa.

## Regras
- **Todas as das filas de 07/12 e de 08/12**: nenhuma empresa com nome, código ou CNPJ no repositório, no registro, no
  DUVIDAS, no commit ou na conversa (a empresa é a posição dela na lista); todo valor, dia e arquivo **só no PC**, em
  `C:\ponte-dominio\fechamento\`; nem uma contagem por empresa na tela ou no repositório; não abra o
  `C:\ponte-dominio\config.ini` nem os `.pfx`; nunca em mês fechado; não rode nada entre 6h50 e 7h20, nem entre 8h20 e
  9h00.
- **Tudo pelo `--honorarios`**, com as saídas de 07/12 e o `honorarios.json` de 08/12 que já estão no PC (**sem** o
  `--pedir`). O grupo 3 (`--grupo 3`, as pastas e o `honorarios-grupo3.json` dele) fica de fora desta fila.
- Código: só `ponte/rascunhos/contabilidades.py` e os dois arquivos desta fila. Não mexa em `ponte/consultas/`,
  `ponte/*.py`, `supabase/`, nas telas nem nos testes.
- Commits em pt-BR.

## Antes de começar
```
git fetch origin --prune
git checkout -b fila-10-12-honorarios-padrao origin/main
py -3 tests/ponte.test.py
```
O teste tem de terminar em "Tudo certo.". **Copie todos os `.csv` das 68 pastas**, como estão (o `arquivo.csv`, os
`se-nao-…csv` e os `socio.csv`), pra `C:\ponte-dominio\fechamento\antes-1012-hon\` (uma subpasta por empresa, como lá):
é com eles que o item 3 confere que nada do que existe mudou.

## 1. A conta e o par do padrão
1. **O padrão:** nas empresas das 68 com a provisão no passado (o modo `provisão` do `gerar_honorarios_conta_azul`, 34
   em 08/12), fora as de plano de outra estrutura (`Dados.outra_estrutura()`), conte cada par da provisão (a despesa e
   o a pagar) **pela classificação completa** das duas contas no plano da empresa (`d.contas[c]['classificacao']`), não
   pelo código reduzido. O par do padrão é o que a maioria usa. Anote também se o código reduzido das duas é o mesmo em
   todas as que usam o par.
2. **O dia da provisão do padrão:** o dia que as empresas do par usam (o `dia_comum` de cada uma). A maioria no último
   dia do mês: o último dia do mês. Senão, o dia mais comum entre elas (no mês mais curto, o último dia dele).
3. **Nas 14:** a conta de despesa é a analítica da empresa com a classificação da despesa do padrão, e o a pagar, a com
   a classificação do a pagar do padrão.
   - Nas 13 com duas candidatas, a despesa tem de ser uma das duas. Não sendo, a decisão fica, dizendo o porquê.
   - Na que não tem nenhuma candidata, vale a conta com a classificação do padrão, se o plano tiver (o nome pode estar
     abreviado, e o filtro do "honor" não achou), com a marca "conferir: a conta do padrão, achada pela classificação".
   - Faltando no plano a conta da despesa ou a do a pagar, a decisão fica, com o texto "criar no plano a conta
     <classificação> <nome> do padrão das outras contabilidades".
   - Na de plano de outra estrutura, a decisão fica como está.
4. **O nome das duas contas do padrão:** o plano das saídas não guarda a descrição. Leia do Domínio só o nome
   (`nome_cta`) das duas contas do padrão, no plano de uma das empresas que usam o par, pelo mesmo script, com a conexão e
   a trava de sempre. Nada de lançamento, nada de outra conta.

## 2. As linhas
1. Nas que ganharam a conta e o par: os honorários do Conta Azul como no modo da provisão da fila de 08/12 (as mesmas
   regras do 1.2 de lá, com o par do padrão e o dia do item 1.2 no lugar do par e do dia do passado): a provisão de cada
   mês aberto, o pagamento pelo caixa no dia e no valor pagos, e o adicional e os extras sem provisão (a empresa não tem
   o passado que os provisionasse). O "nada em dobro" e o caixa nunca negativo, como lá, contra as saídas de 07/12.
2. **No `honorarios.csv`** da pasta da empresa, no leiaute 37 do `arquivo.csv`, com a marca "conferir: sem o passado, a
   conta e o par do padrão das outras contabilidades" em cada linha. O `arquivo.csv` não muda.
3. **O relatório da empresa e o índice:** a seção dos honorários diz de onde veio a conta ("a conta do padrão das
   outras contabilidades: <classificação>") e que as linhas estão no `honorarios.csv`; a decisão de antes sai. O índice
   ganha o `honorarios.csv` na lista dos arquivos da empresa.
4. **As outras 54 empresas:** nada muda.

## 3. Rodar e conferir
1. `py -3 ponte/rascunhos/contabilidades.py --honorarios --todas` (sem o `--pedir`) e, depois, `--indice`.
2. **Todos os `.csv` de antes iguais byte a byte** à cópia do "Antes de começar". O que é novo vai só pro
   `honorarios.csv` das empresas das 14 que ganharam a conta. Algum diferente: ache o porquê e conserte até ficarem
   iguais. Não dando, pare, registre (quantos e o porquê, sem dado) e push.
3. **A empresa do teste** segue igual.
4. `py -3 tests/ponte.test.py`: "Tudo certo.".

## 4. O DUVIDAS e o registro
`docs/FILA-CODE-2026-12-10-HONORARIOS-PADRAO-DUVIDAS.md`, **só totais de todas juntas e a estrutura do plano**:
- a conta e o par do padrão: a classificação e o nome das duas contas, quantas das empresas com a provisão no passado
  usam o par (e as que usam outro, quantas e com qual grupo), se o código reduzido é o mesmo em todas e o dia;
- das 14: quantas ganharam a conta e o par, e quantas seguem com a decisão, por motivo;
- as linhas novas no `honorarios.csv`, por tipo (provisões, pagamentos, adicionais e extras), e as que não entraram,
  por motivo;
- as decisões antes e agora, e as empresas com o caixa negativo antes e agora;
- **à parte:** quantas das empresas sem o passado ganharam em 08/12 os honorários sem a provisão (a despesa no dia do
  pagamento, pela regra do 1.2.8 com uma conta só). O Samuel vai dizer se elas também passam pro padrão: aqui elas não
  mudam.
Depois, o registro abaixo, o commit e `git push origin fila-10-12-honorarios-padrao`.

## Registro
| Data | Item | Situação / observação |
|---|---|---|
| 10/12/2026 | Antes | Fila achada pelo plantão das 16h50. O ramo saiu da `origin/main`; `py -3 tests/ponte.test.py`: "Tudo certo.". Os 188 `.csv` das 68 pastas (e os 39 das do grupo 3) copiados pra `antes-1012-hon`, conferidos um a um. |
| 10/12/2026 | 1 | O padrão: a despesa **32204015 HONORÁRIOS** contra o a pagar **21501004 HONORÁRIOS A PAGAR**, no dia 30, em 30 das 32 empresas com a provisão no passado (fora 2 de plano de outra estrutura), com o mesmo código reduzido em todas. O plano escreve a classificação em duas larguras (3220400015 é a mesma conta): o script compara o grupo e o número. O nome das duas contas lido do Domínio às 16h58, e nada mais. |
| 10/12/2026 | 1.3 e 2 | Das 14: 9 ganharam a conta e o par (8 com o `honorarios.csv`, 113 lançamentos) e 5 seguem com a decisão (3 de plano de outra estrutura, 1 sem o a pagar no plano e 1 em que a conta do padrão não é uma das duas). O relatório diz de onde veio a conta, e o índice mostra o `honorarios.csv`. |
| 10/12/2026 | 3 | `--honorarios --todas` (sem o `--pedir`) e `--indice`, às 17h18: os 227 `.csv` de antes iguais byte a byte, e os leiautes também; novo, só o `honorarios.csv` de 8 empresas. Os relatórios das outras 54 iguais. A empresa do teste igual. O teste da ponte: "Tudo certo.". |
| 10/12/2026 | 4 | O DUVIDAS com os totais: decisões 121 → 117, o caixa negativo 18 → 19, e as 16 empresas que em 08/12 ficaram sem a provisão, pro Samuel decidir. A revisão independente (3 leitores, 12 achados, 11 tratados) e 15 cenários inventados rodaram antes da rodada de verdade. |
