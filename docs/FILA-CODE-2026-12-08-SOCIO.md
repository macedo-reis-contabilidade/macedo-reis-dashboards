# Fila do Claude Code — 08/12/2026 · o serviço pessoal do sócio como despesa diversa, e o objetivo do Samuel no índice · branch `fila-08-12-socio`

> **Para o Code do PC do escritório.** Esta fila vem depois da de 08/12 dos honorários
> (`docs/FILA-CODE-2026-12-08-HONORARIOS.md`, feita: o registro dela fecha às 04h31). **Leia as filas de 07/12 e de
> 08/12 antes** (as contabilidades e os honorários): esta só muda um pedaço do que elas fizeram.
> Faça os itens **inteiros, sem parar pra perguntar**. Na dúvida, a opção que **muda menos**, anotada em
> `docs/FILA-CODE-2026-12-08-SOCIO-DUVIDAS.md`. Commit e `git push origin fila-08-12-socio`. **Nunca** push em `main`
> nem merge pra ela.
> **Esta fila não abre o Domínio, não muda a ponte, não grava nada no Domínio e não importa nada.**

## O que é
- **A decisão do Samuel** (08/12/2026, às 8h07), sobre os pagamentos ao escritório de serviço pessoal do sócio (o IRPF,
  a declaração ou o MEI dele) que a empresa pagou: *"mais fácil lançar isso como despesa diversa mesmo"*. Hoje eles
  pedem decisão (36 pagamentos, em 29 empresas: a seção 4 do DUVIDAS de 08/12). Passam a entrar como **a despesa
  diversa contra o caixa, no dia e no valor pagos**, num arquivo à parte, o `socio.csv`.
- **O objetivo** (o Samuel, no mesmo recado): *"produtividade e fazer só o crucial, não vai ser possível fechar o ano
  de forma 'perfeita' pois muitas coisas dependem do próprio cliente e será tratado em reuniões"*. O índice e o
  relatório de cada empresa passam a dizer isso a quem cuida da contabilidade.
- **A conta de honorários das 14 empresas sem passado** (a outra regra) fica como está: o Samuel vai ver com calma.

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
git checkout -b fila-08-12-socio origin/main
py -3 tests/ponte.test.py
```
O teste tem de terminar em "Tudo certo.". **Copie o `arquivo.csv` e os `se-nao-…csv` das 68 pastas**, como estão, pra
`C:\ponte-dominio\fechamento\antes-0812\` (uma subpasta por empresa, como lá): é com eles que o item 3 confere que nada
mudou.

## 1. O serviço pessoal do sócio, como despesa diversa
Na parte dos honorários pelo Conta Azul (hoje o trecho "1.2.5 e 1.2.7: o que não entra", que só põe no relatório):
1. **Quais**: os pagamentos das parcelas do tipo `pessoal` e o da empresa do teste lido do `arquivo-final.csv` de
   `teste\` (o extra marcado "conferir", que o Claude conferiu em 07/12 como serviço pessoal do sócio). **Do jeito do
   extra sem provisão** (o `else` do 1.2.6): só o pagamento com o dia num mês aberto (o de mês fechado é do passado; a
   parcela em aberto não entra, porque a despesa é no dia do pagamento), o mês sem nada no Domínio de fora (contado nos
   pulados), a parcela com estorno como no extra, e nunca a parcela perdida.
2. **A conta**: a analítica de resultado de natureza devedora (como o 1.2.8: `d.de_resultado(c) and d.lado(c) in ('D',
   None)`) com a marca `tem_diversas` do `contabilidades_contas.sql` (a descrição com "DIVERS"). Uma só: ela. Mais de
   uma: a única delas com lançamento da empresa (`usada`). Nenhuma, ou mais de uma sem dar pra escolher: **pede
   decisão**, dizendo isso (as candidatas pelo grupo e o título do plano modelo, com "— com lançamento", como o 1.2.8),
   e nada é gerado.
3. **A linha**: débito na despesa diversa, crédito no caixa (o `self.cx`, o mesmo dos honorários), no dia e no valor
   pagos, pelo `lancar` (o juro e a multa da baixa, o nada em dobro do 1.2.9, o outro valor no Domínio e as marcas da
   empresa valem como em toda linha dos honorários). O histórico: `SERVICO PESSOAL DO SOCIO PAGO PELA EMPRESA`. A regra:
   "o serviço pessoal do sócio pago pela empresa, como despesa diversa (decisão do Samuel, 08/12/2026)".
4. **O arquivo**: o `socio.csv` (e o `socio-leiaute.txt`), um `Arquivo` novo, com o "quando": "sempre: o serviço
   pessoal do sócio que a empresa pagou, como despesa diversa (decisão do Samuel, 08/12/2026)". **Fora do
   `arquivo.csv` de propósito**: a Adaini pode já ter importado o `arquivo.csv` de alguma empresa, e ele não pode
   mudar. O `socio.csv` entra em todo lugar que hoje junta o `arquivo.csv` e os `se-nao-…` (a ordem das linhas, a trava
   do mês fechado, os saldos e a conferência, o caixa negativo, a prova, o relatório, o resumo e o índice). O
   `--leiaute` já pega todo `.csv` da pasta.
5. **O que pede decisão**: o item do serviço pessoal sai quando as linhas entraram, e fica, com o porquê novo, só na
   empresa sem a conta (o 2).

## 2. O índice e o relatório, com o objetivo
1. **No índice**, logo depois da lista do alto: "O objetivo (o Samuel, 08/12/2026): produtividade e só o crucial. Em
   cada empresa, o crucial é o "Por onde começar" do relatório (as rotinas no Domínio, as linhas "conferir", a
   importação e a conferência dos saldos) e o que pede decisão. O resto (a leitura, os pontos a ajustar, a prova e o que
   pedir ao cliente) é pauta pras reuniões com o cliente: não precisa ser resolvido pra fechar o ano." A coluna dos
   arquivos mostra o `socio.csv` como os outros.
2. **No relatório de cada empresa**, no fim do "Por onde começar", a mesma ideia numa linha: "Pra fechar o ano, basta
   este bloco e o que pede decisão (mais abaixo). O resto deste relatório é pauta pras reuniões com o cliente (o
   objetivo do Samuel, 08/12/2026: produtividade e só o crucial)." O passo da importação passa a dizer também o
   `socio-leiaute.txt`, quando houver.

## 3. Rodar e conferir
1. `py -3 ponte/rascunhos/contabilidades.py --honorarios --todas` (sem o `--pedir`) e, depois, `--indice`.
2. **O `arquivo.csv` e os `se-nao-…csv` das 68 saem com os mesmos lançamentos de antes** (o par, o dia, o valor e o
   histórico; o ideal, byte a byte), contra a cópia do "Antes de começar". Algum diferente: ache o porquê e conserte
   até ficarem iguais (as linhas novas vão só pro `socio.csv`). Não dando, pare, registre (quantos e o porquê, sem
   dado) e push.
3. **A empresa do teste** segue batendo com `teste\` no que batia, e o `socio.csv` dela tem a linha do extra marcado
   "conferir" lá (o dia e o valor de lá, na conta nova).
4. `py -3 tests/ponte.test.py`: "Tudo certo.".

## 4. O DUVIDAS e o registro
`docs/FILA-CODE-2026-12-08-SOCIO-DUVIDAS.md`, **só totais de todas juntas**: as empresas com `socio.csv` e os
lançamentos nele; os pagamentos do serviço pessoal que não entraram, por motivo (sem a conta, mais de uma conta, mês
sem nada, em dobro, mês fechado); as decisões antes (135) e agora; as empresas com o caixa negativo antes (18) e
agora; a conferência do item 3 (quantos `.csv` iguais). Depois, o registro abaixo, o commit e
`git push origin fila-08-12-socio`.

## Registro
| Data | Item | Situação / observação |
|---|---|---|
| 08/12/2026 09h01 | Antes | O ramo saiu da `origin/main`; o teste da ponte deu "Tudo certo.". O `arquivo.csv` e os `se-nao-…csv` das 68 pastas (175 arquivos) copiados pra `antes-0812`, uma subpasta por empresa. O código foi escrito às 8h30 e só rodou depois das 9h (a janela das tarefas do Domínio). |
| 08/12/2026 09h05 | 1 | Feito: o serviço pessoal do sócio como despesa diversa contra o caixa, no `socio.csv`, gerado por último e com arquivo e contadores próprios (o `arquivo.csv` não muda). A conta pela regra da fila: nenhuma empresa com uma "divers" só; entra quando uma é a única com lançamento (7 empresas, 10 lançamentos); 21 pedem decisão, agora com o código de cada candidata no relatório do PC (várias caem no mesmo grupo: DUVIDAS, seção 3). |
| 08/12/2026 09h05 | 2 | Feito: o objetivo no índice (logo depois da lista do alto) e no fim do "Por onde começar" dos 68 relatórios; o passo da importação diz o `socio-leiaute.txt` nas 7 que têm. |
| 08/12/2026 09h06 | 3 | `--honorarios --todas` e `--indice`, sem o `--pedir`: os 175 `.csv` iguais byte a byte à cópia de antes. A empresa do teste segue batendo no que batia, e o `socio.csv` dela tem a linha do extra marcado "conferir" (o dia e o valor de lá). O teste da ponte: "Tudo certo.". |
| 08/12/2026 09h08 | 4 | O DUVIDAS com os totais: decisões 135 → 127, o caixa negativo 18 → 18, os pagamentos que não entraram por motivo e uma regra mais estreita da conta pro Samuel decidir. |
| 08/12/2026 09h22 | 4 | A revisão independente do diff: 4 achados de correção consertados (a linha do objetivo depois das marcas, o aviso do mês sem nada, a decisão do serviço pessoal de parcela perdida e o texto do quadro dos saldos; DUVIDAS, seção 3, item 5), nenhum de privacidade. Refeitas as 68 e o índice: os 175 `.csv` seguem iguais byte a byte, os números os mesmos, a empresa do teste igual e o teste da ponte "Tudo certo.". |
| 08/12/2026 10h | Conferência (sessão do Samuel) | Revisado o diff do ramo: nenhuma empresa, código, CNPJ ou valor no repositório (o 32204 do DUVIDAS é o grupo do plano modelo); o `arquivo.csv` e os `se-nao-…` fora do caminho do sócio (o `gerar_socio` roda por último, com arquivo e contadores próprios); as contas batem (73 pagamentos = 10 + 37 + 25 + 1; 29 empresas = 7 + 21 + 1); `py_compile` e o teste da ponte, "Tudo certo.". Publicado na `main`. A regra mais estreita da conta (seção 3 do DUVIDAS) fica com o Samuel. |
