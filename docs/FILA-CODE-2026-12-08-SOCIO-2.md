# Fila do Claude Code — 08/12/2026 · a conta diversa das despesas administrativas pro serviço do sócio · branch `fila-08-12-socio-2`

> **Para o Code do PC do escritório.** Esta fila vem depois da de 08/12 do sócio (`docs/FILA-CODE-2026-12-08-SOCIO.md`,
> feita e publicada: o registro dela fecha às 10h). **Leia as filas de 07/12 e de 08/12 antes** (as contabilidades, os
> honorários e o sócio): esta só estreita a escolha da conta do `socio.csv` e muda o texto de uma decisão.
> Faça os itens **inteiros, sem parar pra perguntar**. Na dúvida, a opção que **muda menos**, anotada em
> `docs/FILA-CODE-2026-12-08-SOCIO-2-DUVIDAS.md`. Commit e `git push origin fila-08-12-socio-2`. **Nunca** push em
> `main` nem merge pra ela.
> **Esta fila não abre o Domínio, não muda a ponte, não grava nada no Domínio e não importa nada.**

## O que é
- **A decisão do Samuel** (08/12/2026, às 9h45, o "Pode" pra regra mais estreita da seção 3 do DUVIDAS do sócio): nas
  empresas em que a regra de hoje não acha a conta diversa (as 21 que pedem decisão), o serviço pessoal do sócio entra
  na despesa "divers" do **grupo das despesas administrativas** (32204 no plano modelo), quando ela é a única do grupo
  ou a única do grupo com lançamento. Pela conta do DUVIDAS, 6 das 21; as outras 15 seguem pedindo a escolha de quem
  cuida da contabilidade.
- **De quebra, o texto do 1.2.8** (a conta dos honorários das 14 empresas sem o passado, que o Samuel ainda vai ver):
  as candidatas com o código da conta no plano da empresa na frente, como a decisão do sócio já mostra (a seção 3, item
  2, do DUVIDAS do sócio). Só o texto do relatório: a regra do 1.2.8 não muda e nada é gerado a mais.

## Regras
- **Todas as das filas de 07/12 e de 08/12**: nenhuma empresa com nome, código ou CNPJ no repositório, no registro, no
  DUVIDAS, no commit ou na conversa (a empresa é a posição dela na lista); todo valor, dia e arquivo **só no PC**, em
  `C:\ponte-dominio\fechamento\`; nem uma contagem por empresa na tela ou no repositório; não abra o
  `C:\ponte-dominio\config.ini` nem os `.pfx`; nunca em mês fechado; não rode nada entre 6h50 e 7h20, nem entre 8h20 e
  9h00.
- **O Domínio não é aberto**: tudo pelo `--honorarios`, com as saídas de 07/12 e o `honorarios.json` de 08/12 que já
  estão no PC (**sem** o `--pedir`).
- Código: só `ponte/rascunhos/contabilidades.py` e os dois arquivos desta fila. Não mexa em `ponte/consultas/`,
  `ponte/*.py`, `supabase/`, nas telas nem nos testes.
- Commits em pt-BR.

## Antes de começar
```
git fetch origin --prune
git checkout -b fila-08-12-socio-2 origin/main
py -3 tests/ponte.test.py
```
O teste tem de terminar em "Tudo certo.". **Copie o `arquivo.csv`, os `se-nao-…csv` e os `socio.csv` das 68 pastas**,
como estão, pra `C:\ponte-dominio\fechamento\antes-0812-2\` (uma subpasta por empresa, como lá): é com eles que o item 3
confere o que mudou.

## 1. A conta diversa das despesas administrativas
No `gerar_socio`, **só quando a regra de hoje não acha a conta** e há candidatas (as despesas de resultado devedoras com
"divers" na descrição, as de hoje):
1. **As candidatas do grupo 32204** (as despesas administrativas do plano modelo). Uma só: ela. Mais de uma: a única
   delas com lançamento da empresa (`usada`). Nenhuma no grupo, ou mais de uma sem dar pra escolher: **a decisão fica
   como hoje**.
2. **Não nas empresas de plano de outra estrutura** (a fila de 11/11/2026: nelas o grupo pelos 5 dígitos não é o do
   modelo): a decisão fica. Use o jeito mais simples de reconhecê-las que se sustente nas 68 e diga no DUVIDAS qual
   foi e quantas das 21 são.
3. **A linha é a de hoje** (o `lancar`, o histórico, a regra, o `socio.csv`), **sem marca nova**: o relatório diz de
   onde veio a conta, no `socio_conta_de` ("das N despesas com "divers" na descrição, a única do grupo das despesas
   administrativas", ou "…, a única com lançamento no grupo das despesas administrativas").
4. **A regra de hoje não muda**: as 7 empresas que já têm o `socio.csv` ficam com a mesma conta e as mesmas linhas.

## 2. O texto do 1.2.8
Na decisão dos honorários sem o passado ("os honorários: a empresa não tem o passado deles, e o plano tem…"), cada
candidata como na decisão do sócio: o código da conta no plano da empresa na frente (`d.nome_conta(c)`), com o "— com
lançamento", separadas por "; " (um dos títulos tem vírgula). Só o texto.

## 3. Rodar e conferir
1. `py -3 ponte/rascunhos/contabilidades.py --honorarios --todas` (sem o `--pedir`) e, depois, `--indice`.
2. **O `arquivo.csv` e os `se-nao-…csv` das 68 iguais byte a byte** à cópia do "Antes de começar", e **os `socio.csv`
   das 7 que já tinham, também**. Algum diferente: ache o porquê e conserte até ficarem iguais (o que é novo vai só pro
   `socio.csv` das empresas que não tinham). Não dando, pare, registre (quantos e o porquê, sem dado) e push.
3. **A empresa do teste** segue igual (o `socio.csv` dela com a mesma linha).
4. `py -3 tests/ponte.test.py`: "Tudo certo.".

## 4. O DUVIDAS e o registro
`docs/FILA-CODE-2026-12-08-SOCIO-2-DUVIDAS.md`, **só totais de todas juntas**: as empresas com `socio.csv` e os
lançamentos nele, antes (7 e 10) e agora; os pagamentos do serviço pessoal que não entraram, por motivo, antes e agora;
as decisões antes (127) e agora; as empresas com o caixa negativo antes (18) e agora; como o script reconhece o plano
de outra estrutura e quantas das 21 são; a conferência do item 3 (quantos `.csv` iguais). Depois, o registro abaixo, o
commit e `git push origin fila-08-12-socio-2`.

## Registro
| Data | Item | Situação / observação |
|---|---|---|
| 08/12/2026 10h30 | Antes | O ramo saiu da `origin/main`; o teste da ponte deu "Tudo certo.". O `arquivo.csv`, os `se-nao-…csv` e os `socio.csv` das 68 pastas (182 arquivos, 7 deles `socio.csv`) copiados pra `antes-0812-2`, uma subpasta por empresa. |
| 08/12/2026 10h33 | 1 | Feito: sem a conta pela regra de antes, a "divers" do grupo das despesas administrativas (a única do grupo, ou a única dele com lançamento), fora do plano de outra estrutura (`Dados.outra_estrutura()`: a metade ou mais das contas com lançamento fora dos grupos do modelo, ou o grupo 3 credor; 5 das 68, nenhuma das 21). 6 das 21 ganharam a conta; 15 seguem pedindo decisão, com o texto de antes. |
| 08/12/2026 10h33 | 2 | Feito: a decisão do 1.2.8 com o código de cada conta candidata na frente, separadas por "; " (13 das 14 empresas têm 2 candidatas; 1 não tem nenhuma). Só o texto. |
| 08/12/2026 10h34 | 3 | `--honorarios --todas` e `--indice`, sem o `--pedir`: os 182 `.csv` de antes iguais byte a byte (os 175 `arquivo.csv` e `se-nao-…` e os 7 `socio.csv`); 6 `socio.csv` novos, todos de empresas que não tinham. A empresa do teste igual. O teste da ponte: "Tudo certo.". |
| 08/12/2026 10h35 | 4 | O DUVIDAS com os totais: o `socio.csv` de 7 empresas e 10 lançamentos pra 13 e 17; as decisões 127 → 121; o caixa negativo 18 → 18; o plano de outra estrutura e quantas das 21 (nenhuma). |
| 08/12/2026 10h47 | 4 | A revisão independente do diff: 3 achados consertados (o plano invertido pela natureza crua do Domínio, o rótulo do resumo e um comentário fora do lugar; DUVIDAS, seção 4, item 0), nenhum de privacidade. Refeitas as 68 e o índice: os 182 `.csv` seguem iguais byte a byte, os 6 `socio.csv` novos e os números os mesmos, 5 planos de outra estrutura e nenhum das 21, a empresa do teste igual e o teste da ponte "Tudo certo.". |
| 08/12/2026 11h | Conferência (sessão do Samuel) | Revisado o diff do ramo: nenhuma empresa, código, CNPJ ou valor no repositório (o 32204 é o grupo do plano modelo); a regra nova só entra quando a de antes não acha a conta, então as 7 que já tinham o `socio.csv` ficam iguais; as contas batem (73 pagamentos = 17 + 18 + 37 + 1; 29 empresas = 13 + 15 + 1; decisões 127 − 6 = 121); `py_compile` e o teste da ponte, "Tudo certo.". Publicado na `main`. |
