# Dúvidas e números — fila de 10/12/2026, os prazos do DP no Domínio · branch `fila-10-12-dp`

> **Só o escritório inteiro e contagens.** Nenhuma empresa, código, nome ou valor: o resultado por empresa ficou só no
> PC, em `C:\ponte-dominio\prazos_dp_*.txt`. Nada foi gravado no Domínio, a ponte não mudou e nada foi instalado.
>
> **O dia usado em todos os testes: 09/12/2026.** A cópia de cada rascunho com `'2026-12-09'` no lugar do `?`, rodada
> pelo `dominio sql` de 23h05 de 09/12 a 0h35 de 10/12. Os números são da versão final, depois das duas revisões
> (seção 5).
>
> **A base dos números:**
> - Os ativos e o corte das empresas do `jornadas.sql` valem no `dp_ferias.sql`, no `dp_experiencia.sql`, no
>   `dp_afastamentos.sql` e nas conferências deles.
> - O `dp_esocial.sql` e o `dp_esocial_tipos.sql` têm só o corte das empresas: os eventos são da empresa, de qualquer
>   empregado.
>
> As exceções, cada uma dita na sua seção:
> - o (c) da conferência das férias tem o corte das empresas, mas todos os empregados;
> - o histórico das cadeias dos afastamentos também;
> - a conferência do eSocial põe no corte também a empresa com a folha do mês anterior calculada;
> - a coluna `reaberta` da conferência do eSocial não tem corte nenhum: conta toda empresa com o S-1299 aceito no mês
>   anterior.

## 0. Os rascunhos
| rascunho | o que é | tempo no banco |
|---|---|---|
| `dp_ferias.sql` | por empresa: as férias que vencem | 1,5 s |
| `dp_ferias_conferencia.sql` | uma linha: a conferência (a), (b) e (c) do item 1 | 2,0 s |
| `dp_experiencia.sql` | por empresa: o contrato de experiência | 1,8 s |
| `dp_experiencia_conferencia.sql` | uma linha por prazo: a conferência e os prazos mais usados | 1,9 s |
| `dp_afastamentos.sql` | por empresa: o afastamento por doença ou acidente | 1,3 s |
| `dp_afastamentos_conferencia.sql` | uma linha: as quatro colunas contra o `afastados` do `jornadas.sql`, e as cadeias | 16,3 s |
| `dp_afastamentos_tipos.sql` | uma linha por tipo: os abertos por faixa de dias | 1,6 s |
| `dp_afastamentos_cadeias.sql` | uma linha por par de tipos: as linhas emendadas e as voltas | 1,1 s |
| `dp_esocial.sql` | por empresa: o eSocial recusado | 1,9 s |
| `dp_esocial_conferencia.sql` | uma linha: a folha do mês anterior contra o S-1299 aceito | 1,3 s |
| `dp_esocial_tipos.sql` | uma linha por evento e resposta: os recusados | 1,3 s |
| `dp_conferencia_empresas.sql` | por empresa, só pro arquivo do PC: o que a Vitória confere | 1,3 s |

- Todos têm um `?` só, o dia da leitura.
- Do comando até a volta, de 5 a 20 s cada, contando o Python e a conexão.
- Nenhum passou dos 60 s. Nenhum comando da ponte falhou.
- A conferência dos afastamentos é a mais pesada (16,3 s): as subconsultas do histórico das cadeias. Na ponte, ela não
  roda, porque é só conferência.

## 1. As férias que vencem (`dp_ferias.sql`)
### As tabelas e as colunas (a descrição do catálogo)
**`bethadba.FOFERIAS_AQUISITIVOS`** ("CADASTRO DE PERIODOS ARQUISITIVOS", 7.615 linhas). Colunas usadas:

| coluna | descrição | |
|---|---|---|
| `CODI_EMP` | "CODIGO EMPRESA" | |
| `I_EMPREGADOS` | "CODIGO" | só no join |
| `I_FERIAS_AQUISITIVOS` | "SEQUENCIA DE PERIODOS AQUISITIVOS" | |
| `DATA_FIM` | "DATA DO FIM DO PERIODO AQUISITIVO" | |
| `SITUACAO` | "SITUACAO (GOZADO, PERDIDA ETC...)" | |
| `DIAS_DIREITO` | "NUMERO DE DIAS DE DIREITO" | |
| `DIAS_GOZADOS` | "NUMERO DE DIAS GOZADOS" | |
| `DIAS_ABONO` | "NUMERO DE DIAS CONVERTIDOS EM ABONO" | |

Os dias são "não nulo". Só na exploração:
- `LIMITE_PARA_GOZO` ("DIA MAXIMO PARA INICIO O GOZO SEM MULTA");
- `AFAST_PREVIDENCIA` ("DIAS AFASTADOS PELA PREVIDENCIA");
- `DIAS_FALTAS` ("NUMERO DE DIAS DE FALTAS");
- `DATA_FIM_PERDIDA` ("BACKUP DA DATA FIM QUANDO PERDIDO DIREITO A FERIAS");
- `TIPO` ("TIPO DE CONTROLE DO PERIODO AQUISITIVO").

**`bethadba.FOFERIAS_PROGRAMACAO`** ("PROGRAMAÇÃO E AVISO DE FERIAS", 10.336 linhas):

| coluna | descrição | |
|---|---|---|
| `CODI_EMP` | "CODIGO EMPRESA" | |
| `I_EMPREGADOS` | "CODIGO" | só no join |
| `I_FERIAS_PROGRAMACAO` | "Código da programação de férias" | |
| `TIPO` | "1=PROGRAMACAO, 2=AVISO" | com o aviso, valem a data e os dias dele |
| `I_FERIAS_AQUISITIVOS` | "SEQUENCIA DE PERIODOS AQUISITIVOS" | |
| `I_FERIAS_GOZO` | "SEQUENCIAL DE PERIODOS DE GOZO" | |
| `GOZO_INICIO` | "Data de início do gozo de férias" | |
| `DIAS_GOZO` | "Data numérica para a quantidade de dias de gozo de férias" | não nulo |
| `DIAS_ABONO` | "Data numérica para a quantidade de dias de abono" | não nulo |

**`bethadba.FOFERIAS_GOZO`** ("CONTROLE DE GOZO DE FERIAS", 7.761 linhas):
- `CODI_EMP` ("CODIGO EMPRESA") e `I_EMPREGADOS` ("CODIGO", só no join);
- `I_FERIAS_AQUISITIVOS` ("SEQUENCIA DE PERIODOS AQUISITIVOS");
- `GOZO_INICIO` ("INICIO DO GOZO");
- `TIPO` ("Tipo de cálculo das férias. (1=Individual/2=Coletiva/3=Rescisão/4=Manual/5=Provisão/6=Acerto/7=Simulação
  férias/8=Simulação rescisão)", o significado vem do catálogo). Na tabela só há os tipos 1 a 4. Os rascunhos usam os
  1, 2 e 4.

Na conferência, também a `bethadba.fobasesserv` ("Bases - Calculo"):
- `codi_emp` ("Codigo empresa") e `i_empregados` ("Empregado", só na contagem distinta);
- `competencia` ("Competencia"): quase sempre o dia 1º, mas no cálculo de férias pode ser outro dia do mês. Por isso a
  janela é por mês;
- `tipo_process` ("TIPO DE CALCULO");
- `SIMULACAO` ("Simulação de cálculo. (0=Não/1=Sim)").

E os ativos e as empresas, como o `jornadas.sql`.

### O que o Domínio guarda e a regra
**O fim do concessivo não está guardado.** O `LIMITE_PARA_GOZO` é outra coisa: o último dia pra **começar** o saldo sem
a dobra. Ele é o fim do aquisitivo mais 12 meses, menos o saldo, mais 1 dia:
- bate em 1.811 dos 1.813 períodos sem nada gozado e em 229 dos 232 em parte;
- nos já gozados (saldo 0), cai no dia seguinte ao fim do concessivo.

Por isso **o fim do concessivo é o fim do aquisitivo mais 12 meses** (CLT, art. 134).

**A situação do período** (contagem de todos os períodos; o significado de cada código saiu dos números, porque o
catálogo só diz "GOZADO, PERDIDA ETC..."):

| código | situação | períodos |
|---|---|---|
| 1 | nada gozado | 1.813 |
| 2 | em parte | 232 |
| 3 | gozado | 5.503 |
| 4 | perdido pelo afastamento da previdência (CLT, art. 133) | 26 |
| 5 | perdido pelas faltas (art. 130) | 41 |

No 4, 24 dos 26 têm mais de 180 dias afastado. No 5, todos os 41 têm mais de 32 faltas. Nos dois, os dias de direito
são zerados, e **os dois ficam de fora**.

**As férias calculadas já estão nos dias gozados**, mesmo com o início depois do dia. Dos cálculos individual, coletivo
e manual (os tipos 1, 2 e 4) com o início a partir de 09/12, 44 quitam o período e 91 o deixam em parte. Há também 3 de
rescisão, que quitam. Então **o saldo** é os dias de direito menos os gozados e
o abono.

**Marcadas** = a programação ainda sem cálculo, com o início **do dia em diante** e até o fim do concessivo, somados os
dias de gozo e de abono:
- "sem cálculo" quer dizer nenhuma linha do mesmo código com o `I_FERIAS_GOZO`;
- a programação e o aviso das mesmas férias contam uma vez. São duas linhas com o mesmo código, uma com o `TIPO` 1 e
  outra com o 2: com o aviso, valem a data e os dias dele; sem ele, os da programação (o aviso pode ter mudado a data);
- a que começou antes do dia e não foi calculada não conta. As férias não saíram, ou o Domínio ficou pra trás, e o
  período segue como falta.

O que há no escritório inteiro:
- 5 códigos sem cálculo;
- 1 código calculado numa linha só;
- 2 programações sem cálculo com o início já passado, em 2 empresas, nenhuma de ativo.

Nenhum número de 09/12 muda por essas duas regras: as duas ficam como proteção.

**As colunas:**
- **Falta** = o saldo maior que os dias marcados. Nas férias em partes (art. 134, § 1º), conta enquanto sobrar saldo.
- `ferias_marcadas_60` = o período do concessivo nos 60 dias, sem falta e com férias marcadas ou calculadas (os tipos
  1, 2 e 4) com o início do dia até o fim do concessivo.
- `ferias_proximo_fim` = o menor fim de concessivo, **do dia em diante**, entre os períodos com falta. Os já vencidos
  não entram: estão no `ferias_vencidas`. Na data em até 60 dias, a empresa sempre tem `ferias_vencem_60` maior que
  zero.
- O empregado conta uma vez por coluna (`COUNT(DISTINCT)`), mesmo com dois períodos.

Ficaram de fora:
- o período ainda incompleto;
- a dilatação do concessivo por afastamento (é parâmetro do Domínio, não lido);
- o afastamento do tipo 9 (Férias) da `FOAFASTAMENTOS`, porque o cálculo já está nos dias gozados.

### Os números (09/12/2026)
| coluna | empregados | empresas |
|---|---|---|
| `ferias_vencem_60` | 10 | 8 |
| `ferias_vencem_30` | 5 | 4 |
| `ferias_vencidas` | 10 | 7 |
| `ferias_marcadas_60` | 6 | 5 |

O arquivo tem 17 empresas: as que têm algum dos quatro números maior que zero.

**O `ferias_proximo_fim` por mês**, nas 31 empresas com algum período ainda a vencer sem as férias. A contagem saiu do
próprio `dp_ferias.sql`, numa cópia sem o `WHERE` do fim:

| mês | empresas |
|---|---|
| dez/26 | 3 |
| jan/27 | 3 |
| fev/27 | 4 |
| mar/27 | 2 |
| abr/27 | 1 |
| mai/27 | 5 |
| jun/27 | 1 |
| jul/27 | 1 |
| ago/27 | 3 |
| set/27 | 1 |
| out/27 | 4 |
| nov/27 | 2 |
| dez/27 | 1 |

### A conferência (`dp_ferias_conferencia.sql`)
**(a)** Ativos com mais de um ano de casa sem nenhum período completo: **0**.

**(b)** Ativos com dois períodos completos ou mais com saldo (o acúmulo): **7, em 4 empresas**. A conta é "com saldo", e
não "sem nada gozado": o período gozado em parte também acumula.

**(c)** As férias gozadas contra os cálculos de férias da `fobasesserv`, em empregados por empresa:
- **a janela**: os 12 meses fechados antes do mês do dia, de dez/2025 a nov/2026. O gozo vai pelo mês do início (a
  `FOFERIAS_GOZO`, os tipos 1, 2 e 4). O cálculo vai pela competência (o 60 e o 61, fora a simulação). O mês do dia fica
  de fora;
- **o recorte**: o corte das empresas, com todos os empregados;
- **o resultado**: **38 empresas batem, 1 difere e 1 só tem o gozo**;
- **a mesma conta só com o 60 do rateio 0** (as férias inteiras, pela fila de 03/11) dá o mesmo;
- **o mês do cálculo**: dos 301 gozos da janela, o cálculo 60 está:
  - só no mês do início: 274;
  - no mês do início e no anterior: 17;
  - só no mês anterior: nenhum;
  - em nenhum dos dois: 10 (5 deles começados em dez/2025).

  Uma primeira contagem, sem o corte das empresas e com o mês do cálculo contado à parte, tinha dado "296 no mês e 11
  no anterior". Ela foi refeita assim.

Sobra uma ponta: a parte do 61 de férias que começaram em novembro de 2025 e terminam em dezembro entra só no cálculo.
Os 10 gozos sem o cálculo 60 perto do início podem explicar a empresa que só tem o gozo.

**As 2 empresas** estão só no PC, em `C:\ponte-dominio\prazos_dp_conferencia_empresas.txt`, saídas do
`dp_conferencia_empresas.sql`: o código da empresa e quantos empregados no gozo e no cálculo, sem empregado nem data.

### Pra decidir
1. **O aviso pelo fim do concessivo ou pelo `LIMITE_PARA_GOZO`.**
   - O rascunho avisa pelo fim do concessivo, como a fila manda.
   - O limite do Domínio é mais cedo: o fim do concessivo menos o saldo, mais 1 dia. Ele avisa enquanto ainda dá pra
     conceder tudo sem a dobra (art. 137).
   - O rascunho dá como marcadas as férias que começam até o último dia do concessivo. Uma programação de 30 dias que
     começa no último dia deixa quase todo o saldo em dobro. Pelo limite, só valeriam as que começam até ele.
2. **A empresa que só tem a data.** Hoje o `ferias_proximo_fim` sai só nas linhas das 17 empresas com algum número (em
   14 delas, com a data). Das 31 com a data, 17 ficam sem linha, todas com a data depois dos 60 dias.
   - Com `OR cnt.ferias_proximo_fim IS NOT NULL` no `WHERE`, o arquivo passa de 17 a 34 empresas (contado).
   - O aviso dos 60 dias não muda com isso.
3. **A Vitória**:
   - as 2 empresas da conferência (c), que estão no arquivo do PC;
   - os 10 com as férias vencidas: o Domínio ficou pra trás, ou estão mesmo em dobro?

## 2. O contrato de experiência (`dp_experiencia.sql`)
### As tabelas e as colunas
**`bethadba.foempregados`** ("Empregados - Cadastro"):

| coluna | descrição |
|---|---|
| `contr_exper` | "Contrato de Experiência : 0=Não Possui (default) / 1=Possui" |
| `QUANTIDADE_DIAS_CONTRATO_EXPERIENCIA` | "Quantidade de dias do contrato de experiência." |
| `QUANTIDADE_DIAS_PRORROGACAO_CONTRATO_EXPERIENCIA` | "Quantidade de dias da prorrogação do contrato de experiência." |
| `fim_praz_det` | "Fim prazo determinado" |
| `pro_praz_det` | "Prorrogação do prazo determinado" |
| `admissao` | "Admissao", na conferência |

Os ativos e as empresas, como o `jornadas.sql`.

A `FOAVISOSVENCIMENTOS` (o aviso de vencimento do Domínio, o `TIPO` 5 = contrato de experiência) não foi usada: o
cadastro já tem as datas.

### A regra
**O cadastro tem as duas datas e confere.** Nos 157 ativos com `contr_exper` 1:
- todos têm o `fim_praz_det`, que é a admissão mais os dias menos 1;
- dos 142 com os dias da prorrogação, o `pro_praz_det` é o fim do primeiro mais os dias em 140. Os 2 que diferem são
  30 + 60, e neles vale a data;
- nenhum tem os dias da prorrogação sem a data. Se tiver, o rascunho usa o fim do primeiro mais os dias;
- o fim do último período é o mais tarde entre o fim do primeiro e o da prorrogação: a prorrogação com a data antes do
  fim do primeiro (erro de cadastro) não encurta o contrato.

**A marca `contr_exper` fica 1 depois do fim.** O contrato que segue vira por prazo indeterminado (arts. 445 e 451) e o
cadastro não muda.

**As colunas:**
- **Em experiência** = `contr_exper` 1 e o dia até o fim do último período (a prorrogação, ou o primeiro sem ela).
- **O período em vigor** = o primeiro até o fim dele; depois, a prorrogação.
- `experiencia_prorrogavel` = no primeiro período, com o primeiro e a prorrogação somando até 90 dias; sem a
  prorrogação no cadastro, o primeiro com menos de 90 dias.
- `experiencia_vencida` = `contr_exper` 1 e o fim do último período antes do dia, sem rescisão.

**Fora:** o cadastro com `contr_exper` 1 e sem o `fim_praz_det`. Não há nenhum nos ativos em 09/12.

### Os números (09/12/2026)
| coluna | empregados | empresas |
|---|---|---|
| `experiencia_10_dias` | 13 | 9 |
| `experiencia_prorrogavel` | 8 | 5 |
| `experiencia_vencida` | 133 | 32 |
| `experiencia_ativos` | 24 | 13 |

O arquivo tem 34 empresas. 109 ativos têm `contr_exper` 0.

### A conferência (`dp_experiencia_conferencia.sql`) e os prazos
- (a) Ativos em experiência admitidos há 90 dias ou mais (no dia, o contrato passa de 90 dias, contado o dia da
  admissão): **0**.
- (b) Cadastros com o primeiro e a prorrogação somando mais de 90 dias: **1** (300 + 30 dias). É um erro de cadastro:
  o contrato de experiência vai até 90 dias.
- Em experiência no dia: **24, em 13 empresas**, por prazo:
  - 30 + 60: 23, em 12 empresas;
  - 45 + 45: 1.
- Todos os 157 ativos com a marca, por prazo:

  | prazo | ativos |
  |---|---|
  | 30 + 60 | 100 |
  | 30 + 30 | 40 |
  | 90 | 8 |
  | 30 | 6 |
  | 45 + 45 | 1 |
  | 45 | 1 |
  | 300 + 30 | 1 |

- A conferência também conta, por prazo, a prorrogação sem a data (nenhuma) e a data da prorrogação diferente dos
  dias (2, nos 30 + 60).
- O 300 + 30 e os 2 com a data da prorrogação diferente estão só no PC, em
  `C:\ponte-dominio\prazos_dp_conferencia_empresas.txt`: o código da empresa e quantos de cada caso.

### Pra decidir
1. **O `experiencia_vencida` sem janela dá 133.** Quase todos são contratos de muito tempo atrás, que seguiram depois
   do fim, com a marca deixada como estava. Só 6 têm o fim nos 30 dias antes do dia. Pro vigia, há dois caminhos:
   - uma janela (os últimos 30 dias, por exemplo);
   - a Vitória acertando a marca no Domínio. Ela precisa confirmar se a marca fica assim mesmo depois do fim.
2. **A Vitória**: o 300 + 30 e as 2 datas de prorrogação diferentes, no arquivo do PC.

## 3. O afastamento que passa de 15 dias (`dp_afastamentos.sql`)
### As tabelas e as colunas
**`bethadba.FOAFASTAMENTOS`** ("AFASTAMENTOS DOS EMPREGADOS", 15.758 linhas):

| coluna | descrição | |
|---|---|---|
| `CODI_EMP` | "CODIGO EMPRESA" | |
| `I_EMPREGADOS` | "CODIGO" | só no join |
| `DATA_REAL` | "Data Real" | o começo; não nulo |
| `DATA_FIM` | "Data fim" | o último dia afastado |
| `I_AFASTAMENTOS` | "Código do afastamento referente ao tipo de afastamento da FOAFASTAMENTOS_TIPO" | |

Só na exploração: `SOMAR_DIAS_AFASTAMENTO_ANTERIOR` ("Somar os dias do afastamento anterior. (0=Não/1=Sim)").

**`bethadba.FOAFASTAMENTOS_TIPOS`** ("TIPOS DE AFASTAMENTOS", 82 linhas): `I_AFASTAMENTOS` ("CODIGO DO AFASTAMENTO"),
`DESCRICAO` ("DESCRICAO").

### Os tipos (a tabela do Domínio, pelo código e pela descrição)
**Doença ou acidente** (as três colunas do aviso). A ferramenta corta a descrição comprida com "…":

| tipo | descrição |
|---|---|
| 3 | Acid. Trabalho período superior a 15 dias |
| 6 | Doença período superior a 15 dias |
| 10 | Novo afast. mesmo acid. trabalho |
| 12 | Novo afast. mesma doença |
| 17 | Acid. Trabalho período igual ou inferior a 15 dias |
| 18 | Doença período igual ou inferior a 15 dias |
| 37 | Acid. Trabalho período superior a 15 dias (Conversão) |
| 38 | Novo afast. mesmo acid. trabalho (Conversão) |
| 42 | Acid. Trabalho período superior a 30 dias |
| 43 | Doença período superior a 30 dias |
| 44 | Acid. Trabalho período igual ou inferior a 30 dias |
| 45 | Doença período igual ou inferior a 30 dias |
| 49 | Doença profissional igual ou inferior a 15 dias |
| 50 | Doença profissional superior a 15 dias |
| 51 | Novo afast. mesma doença profissional |
| 54 | Doença profissional igual ou inferior a 15 dias FGTS |
| 55 | Doença profissional superior a 15 dias FGTS |
| 56 | Novo afast. mesma doença profissional FGTS |
| 61 | Acid. Trabalho período superior a 15 dias Covid-19 |
| 62 | Doença período superior a 15 dias Covid-19 |
| 63 | Novo afast. mesmo acid. trabalho Covid-19 |
| 64 | Novo afast. mesma doença Covid-19 |
| 65 | Acid. Trabalho período igual ou inferior a 15 dias Covid-19 |
| 66 | Doença período igual ou inferior a 15 dias Covid-19 |
| 67 | Doença profissional igual ou inferior a 15 dias Covid-19 |
| 68 | Doença profissional superior a 15 dias Covid-19 |
| 69 | Novo afast. mesma doença profissional Covid-19 |
| 70 | Doença profissional igual ou inferior a 15 dias FGTS Covi… |
| 72 | Novo afast. mesma doença profissional FGTS Covid-19 |
| 73 | Doença profissional superior a 15 dias FGTS Covid-19 |
| 81 | Acid. Trabalho período igual ou inferior a 15 dias previd… |
| 82 | Acid. Trabalho período igual ou inferior a 15 dias Covid-… |
| 83 | Doença período igual ou inferior a 15 dias previdenciário |
| 84 | Doença período igual ou inferior a 15 dias Covid-19 previ… |
| 85 | Doença profissional igual ou inferior a 15 dias previdenc… |
| 86 | Doença profissional igual ou inferior a 15 dias Covid-19 … |
| 87 | Doença profissional igual ou inferior a 15 dias FGTS prev… |
| 88 | Doença profissional igual ou inferior a 15 dias FGTS Covi… |

**Os outros** (`afast_outros`), todos os demais da tabela:

| tipo | descrição |
|---|---|
| 2 | Afastamento direitos integrais |
| 4 | Serviço militar |
| 5 | Licença maternidade |
| 7 | Licença sem vencimento |
| 11 | Antecipação e/ou prorrogação Licença Maternidade |
| 13 | Exercício de mandato sindical |
| 14 | Aposent. por invalid. acidente de trabalho |
| 15 | Aposent. por invalid. doença profissional |
| 16 | Aposent. por invalid. exceto acid. trab. e doença profiss… |
| 19 | Aborto não criminoso |
| 20 a 22 | as licenças maternidade por adoção |
| 24 e 25 | Outros motivos de afastamento |
| 26 a 29 | as prorrogações da licença maternidade |
| 30 | Recesso do estagiário |
| 31 | Falecimento do contribuinte |
| 32 | Licença paternidade |
| 33 | Afastamento por irregularidade no FGTS |
| 34 | Suspensão |
| 35 | Cárcere |
| 36 | Participação de curso ou programa de qualificação |
| 39 | Ausência justificada |
| 40 | Encerramento de estágio |
| 41 | Licença maternidade por morte da genitora |
| 47 | Licença Prêmio |
| 48 | Serviço militar com direitos integrais |
| 57 | Prorrogação licença paternidade |
| 58 | Inatividade do trabalhador portuário superior a 90 dias |
| 59 | Suspensão do Contrato sem ajuda compensatória |
| 60 | Suspensão do Contrato com ajuda compensatória |
| 89 | Prorrogação Licença Maternidade - Empresa Cidadã |
| 90 | Suspensão contratual decorrente ação trabalhista por resc… |
| 91 | Suspensão contratual para inquérito de apuração de falta … |

**A aposentadoria por invalidez** (14, 15 e 16) **ficou nos outros**: o contrato está suspenso, fora dos 15 dias que a
empresa paga.

**Fora**, a regra do `jornadas.sql`:
- 1 Trabalhando;
- 8 Demitido;
- 9 Férias;
- 23 Transferido;
- 52 Periodo Anterior a admissão;
- 53 Licença Remunerada Férias.

O 46, o 71 e o 74 a 80 não existem na tabela.

Usados no escritório, de doença ou acidente (todos os afastamentos, todo o tempo, sem o corte das empresas: 485 linhas):
- 18: 238;
- 12: 123;
- 6: 116;
- 17: 5;
- 3: 2;
- 10: 1.

### A regra
**Aberto no dia**: o `DATA_REAL` até o dia e o `DATA_FIM` vazio ou a partir do dia, fora os tipos de fora. O próprio
dia conta, porque o `DATA_FIM` é o último dia afastado. É o `>=` do `afastados` do `jornadas.sql`, e a fila, que diz
"depois do dia", foi lida assim: a conferência só bate com a mesma regra.

**O dia**: o dia do afastamento, com o começo como o 1º dia (`DATEDIFF` + 1). É como o Domínio conta o `DATA_FIM`, pelos
dois extremos (fila de 29/10). O 16º dia, de quando o INSS paga (Lei 8.213/1991, art. 60, § 3º), é o `DATEDIFF` 15. As
faixas:
- `afast_10_a_15`: do 10º ao 15º dia, quando o 16º chega em 1 a 6 dias;
- `afast_16_a_45`: do 16º ao 45º;
- `afast_longos`: do 46º em diante.

O de doença ou acidente com menos de 10 dias não entra em nenhuma coluna.

**O começo: as linhas emendadas são um afastamento só.** O DP lança cada atestado novo como uma linha nova: o
"Novo afast. mesma doença" que começa no dia do fim da anterior, ou no dia seguinte. Nas empresas do corte, com todos os
empregados e todo o histórico (`dp_afastamentos_conferencia.sql` e `dp_afastamentos_cadeias.sql`):
- **303 linhas de doença ou acidente**;
- **74 emendadas à anterior** (a imediatamente anterior, pelo começo);
- 54 com a anterior terminada de 2 a 60 dias antes (a volta);
- dos "Novo afast.", só 3 sem nenhuma anterior em 60 dias;
- nenhuma linha sobreposta a outra (a anterior terminando depois do começo da seguinte), nenhuma anterior sem o
  `DATA_FIM` e nenhuma com o mesmo começo.

Os pares (a linha imediatamente anterior → a seguinte; cada linha entra num par só, e as somas batem com as 74 e as
54):

| par | emendadas | volta em 2 a 60 dias |
|---|---|---|
| 12 → 12 | 35 | 5 |
| 6 → 12 | 16 | 3 |
| 18 → 12 | 12 | 1 |
| 18 → 18 | 8 | 38 |
| 3 → 12 | 1 | 0 |
| 6 → 10 | 1 | 0 |
| 18 → 6 | 1 | 0 |
| 6 → 6 | 0 | 4 |
| 3 → 18 | 0 | 1 |
| 6 → 18 | 0 | 1 |
| 10 → 3 | 0 | 1 |

Por isso **o rascunho conta desde o `DATA_REAL` da primeira linha da cadeia emendada**: a linha de doença ou acidente
cujo fim é o dia do começo da seguinte, ou a véspera, por uma consulta recursiva. A cadeia volta até 50 linhas, abaixo
do limite de iterações padrão do SQL Anywhere (100). No 50º elo o começo já está no `afast_longos`.

**A volta depois de uma folga conta sozinha**, como a fila manda (item 3.1). É a volta de 2 a 60 dias, que pela mesma
doença soma com a anterior (Decreto 3.048/1999, art. 75, §§ 3º e 4º, a conferir). O Domínio liga a volta só pelo
tipo ("Novo afast."), sem dizer qual é o afastamento anterior. A marca de somar os dias do anterior está zerada em todos.

**O empregado com dois afastamentos abertos conta uma vez**: no de doença ou acidente de começo mais recente, se tiver;
senão, nos outros. Em 09/12, ninguém tinha dois de doença abertos.

### Os números (09/12/2026)
| coluna | empregados | empresas |
|---|---|---|
| `afast_10_a_15` | 0 | 0 |
| `afast_16_a_45` | 0 | 0 |
| `afast_longos` | 2 | 2 |
| `afast_outros` | 6 | 5 |

Os abertos nos ativos (`dp_afastamentos_tipos.sql`), cada linha pelo próprio começo, sem a cadeia, por tipo e pelo dia
do afastamento:

| tipo | abertos | empresas | até o 15º | 16º ao 45º | 46º ao 180º | 181º em diante |
|---|---|---|---|---|---|---|
| 4 Serviço militar | 2 | 2 | 0 | 0 | 0 | 2 |
| 5 Licença maternidade | 2 | 2 | 1 | 1 | 0 | 0 |
| 6 Doença período superior a 15 dias | 1 | 1 | 0 | 0 | 1 | 0 |
| 12 Novo afast. mesma doença | 1 | 1 | 1 | 0 | 0 | 0 |
| 16 Aposent. por invalid. exceto acid. trab. e doença profiss. | 2 | 2 | 0 | 0 | 2 | 0 |

O "Novo afast. mesma doença" aberto há menos de 10 dias está numa cadeia emendada. Pelo começo da cadeia, ele está no
`afast_longos`. Sem a cadeia, ele estaria fora das colunas e, dali a poucos dias, no `afast_10_a_15` ("o 16º dia
chega"), quando o INSS já paga.

### A conferência (`dp_afastamentos_conferencia.sql`)
A soma das quatro colunas contra o `afastados` do `jornadas.sql`, no mesmo dia:
- **7 empresas com afastado, as 7 batem**;
- 0 de doença com menos de 10 dias;
- 1 aberto em cadeia;
- as linhas do histórico, como acima: 303, 74 emendadas, 54 voltas, 3 "Novo afast." sem anterior.

### Pra decidir
1. **A volta depois de uma folga.**
   - Hoje ela conta sozinha, como a fila manda.
   - O caminho que soma: ligar o "Novo afast." à anterior de doença ou acidente do mesmo empregado terminada até 60
     dias antes, somando os dias. Em todo o histórico, são 54 voltas, de qualquer tipo de doença ou acidente (38 delas
     de um 18 pra outro 18, que pode ser outra doença), e só 3 "Novo afast." sem anterior em 60 dias.
   - **A Vitória**: como ela lança o atestado que passa de 15 dias? Fecha o 18 e abre um 12 no dia seguinte, troca o
     tipo do 18 ou abre um 6? Pelos pares, o comum é a linha nova emendada (12 depois de 12, de 6 ou de 18).
2. **Dois de doença abertos ao mesmo tempo**: o rascunho fica com o de começo mais recente, pelo `MAX`. O `MIN`
   enterraria o afastamento novo sob um 18 antigo esquecido aberto. Em 09/12, nenhum caso.
3. **A aposentadoria por invalidez nos outros**, ou nos longos.
4. **A doença com menos de 10 dias fica fora das colunas**, como a fila manda. Uma quinta coluna mudaria o contrato.
5. **As quatro colunas são dado de saúde** (LGPD, art. 5º, II, e art. 11):
   - `afast_10_a_15`, `afast_16_a_45` e `afast_longos` dizem quantos estão afastados por doença ou acidente;
   - o `afast_outros` junta a licença-maternidade e a aposentadoria por invalidez;
   - numa empresa com 1 ou 2 empregados, isso diz quem é, pra quem conhece a empresa.

   É o mesmo raciocínio da decisão de 11/11/2026 sobre os afastados do grupo pequeno (`GRUPO_MINIMO_JORNADA` em
   `ponte/fonte.py`), e aqui vem com a causa. Apagar o número nas empresas pequenas mataria o aviso justamente onde ele
   importa.

   Quando a versão 6 levar as colunas ao banco, decidir:
   - (a) quem lê: só o DP e os sócios, por uma policy própria ou uma tabela à parte, e não pelo padrão `dominio_*`, lido
     por todo login do escritório;
   - (b) as colunas fora da lista branca do assistente, que manda o texto pra API da IA;
   - (c) o achado do vigia (lido por todos, pelo assistente e no recado da manhã) sem o tipo e sem a faixa, como "N
     afastamento(s) pra conferir no Domínio";
   - (d) se o `afast_outros` vai só como total.

   O `afastados` sem a causa já está no `dominio_mensal` e no assistente. Mexer nele é outra decisão.

## 4. O eSocial recusado (`dp_esocial.sql`)
### Onde o Domínio guarda
**Neste banco**: o envio, a volta e o recibo de cada evento ficam na **`bethadba.FOESOCIAL_DADOS_EVENTOS`** ("Dados dos
eventos para envio ao eSocial.", 131.552 linhas). Colunas usadas:

| coluna | descrição | |
|---|---|---|
| `CODI_EMP` | "Código da empresa." | |
| `I_EVENTO_ESOCIAL` | "Código do evento do eSocial." | |
| `VALIDADO` | "Evento validado. (0=Não/1=Sim)" | |
| `I_RESPOSTA` | "Código da resposta para o evento." | só no `dp_esocial_tipos.sql` |
| `TABELA_DADOS` | "Nome da tabela de dados que gerou o registro." | não nulo; só no join |
| `CHAVE_TABELA_DADOS` | "Chave do registro da tabela de dados." | não nulo; só no join, nunca na saída |
| `COMPETENCIA_CALCULO` | "Competência para gerar os dados do cálculo." | |
| `DATA_CRIACAO_REGISTRO` | "Data de inserção do registro no banco de dados." | |
| `DATA_ALTERACAO_REGISTRO` | "Data da última alteração do registro no banco de dados." | |
| `DATA_HORA_CONCLUSAO` | "Data/hora da conclusão do evento." | |

Só na exploração:
- `I_DADOS_EVENTOS` ("Código do registro de envio.");
- `AGUARDANDO_AJUSTE` ("Quando invalidado, indica se o evento necessita de ajuste antes de ser reenviado.
  (0=Não/1=Sim)");
- `NUMERO_RECIBO` ("Número do recibo.");
- `TIPO_VALIDACAO` ("Tipo de validação. (1=Sistema/2=Manual/3=Conversão/4=Importação)").

O nome do evento vem da **`bethadba.FOESOCIAL_EVENTOS`** ("Eventos do e-Social": `DESCRICAO`, "Descrição do evento do
e-Social", do 1000 ao 3500). O corte das empresas vem da `fobasesserv` e da `geempre` (`codi_emp`, `stat_emp`), como no
`jornadas.sql`. Na conferência, a raiz do CNPJ vem da `geempre`:
- `cgce_emp` ("CNPJ"): os 8 primeiros, só no join, nunca na saída;
- `tins_emp` ("Tipo da inscrição(1 - CNPJ/2 - CPF/3 - CEI/6 - CAEPF)"): só o 1.

**Nunca lidos**: o XML, a descrição da resposta e o NIS.

### A situação de todos os eventos
A segunda coluna junta o `VALIDADO`, o `AGUARDANDO_AJUSTE`, o `NUMERO_RECIBO` e o `TIPO_VALIDACAO`. Não é o significado
do código de resposta: esse não foi lido, porque ficaria na descrição da resposta de cada evento, que fica no Domínio.

| resposta | validado | eventos | empresas |
|---|---|---|---|
| 201 | sim, com recibo | 125.520 | 195 |
| 202 | sim, com recibo | 6.010 | 169 |
| 411 | não, aguardando ajuste, sem recibo | 11 | 1 |
| 401 | sim, com recibo, validação 1 (Sistema) | 10 | 2 |
| sem resposta | não, sem a conclusão | 1 | 1 |

- O 411 é todo de novembro e dezembro de 2026.
- O sem resposta é de uma empresa fora do corte, e saiu dos números.
- **Nenhum não validado tem outra linha validada do mesmo tipo e do mesmo registro.** O reenvio parece atualizar a
  mesma linha.

### A regra
- `esocial_recusados` = não validado, com a conclusão (`DATA_HORA_CONCLUSAO`), sem uma linha validada do mesmo tipo e
  do mesmo registro com a conclusão **depois**.
  - O "depois" é pela conclusão, e não pelo código da linha (`I_DADOS_EVENTOS`): com o reenvio na mesma linha, o código
    não diz o que veio depois.
  - Entra quando a competência do cálculo, o dia em que foi gerado **ou o dia da conclusão** é do mês do dia ou do
    anterior. Assim, o recusado sem data não fica de fora.
  - A igualdade do registro é estrita, de propósito: as duas colunas são "não nulo".
- `esocial_pendentes` = não validado, sem a conclusão, gerado há mais de 2 dias. O dia é o da criação, senão o da
  última alteração; sem nenhum dos dois, conta. O validado sem a conclusão (a validação manual, a conversão, a
  importação) não é pendente: nenhum em 09/12.
- `esocial_aceitos` = os validados com a conclusão no mês do dia.
- `esocial_ultimo_aceito` = o dia da conclusão do último validado. Só sai na empresa com algum número maior que zero.

### Os números (09/12/2026)
| coluna | número | empresas |
|---|---|---|
| `esocial_recusados` | 11 | 1 |
| `esocial_pendentes` | 0 | 0 |
| `esocial_aceitos` (dezembro, até o dia 9) | 985 | 45 |

- `esocial_ultimo_aceito`: em 45 empresas, em dezembro; em 1, em novembro.
- O arquivo tem 46 empresas.

**Os recusados por evento** (`dp_esocial_tipos.sql`, só os não validados, com o corte das empresas, de todo o tempo),
todos com a resposta 411 e na mesma empresa:

| evento | recusados |
|---|---|
| 1200 Remuneração | 4 |
| 1210 Pagamentos | 4 |
| 2205 Alteração Cadastral | 1 |
| 2206 Alteração Contratual | 1 |
| 1010 Rubricas | 1 |

### A conferência (`dp_esocial_conferencia.sql`)
A folha de novembro calculada contra o S-1299 de novembro aceito. O corte é o do `jornadas.sql` mais as empresas com a
folha de novembro calculada, porque é essa folha que se confere.

| caso | empresas |
|---|---|
| as duas | 43 |
| só a folha | 13 |
| só o S-1299 | 0 |
| reaberta (um 1298 validado com a conclusão depois da do último 1299 aceito; sem o corte) | 0 |

Das 13 só com a folha, 2 têm o S-1299 aceito noutra empresa da mesma raiz do CNPJ, porque o eSocial fecha pela matriz.
O S-1299 de novembro vence em 15/12. Então as outras 11 ainda estão no prazo em 09/12.

### Pra decidir
1. **O que é "recusado".** A regra não lê o código de resposta. Ela supõe duas coisas:
   - que a `DATA_HORA_CONCLUSAO` ("conclusão do evento", no catálogo) é a volta do eSocial;
   - que o não validado com a conclusão é a recusa.

   Os indícios a favor: o único sem resposta é também o único sem a conclusão, e os 11 estão "aguardando ajuste".
   **A Vitória** confirma no painel do eSocial do Domínio, só olhando a situação dos 11 eventos da empresa, se o 411 é
   a recusa do eSocial ou um estado do próprio Domínio antes do envio.
2. **O 401 validado com recibo conta como aceito**, porque o Domínio marca como validado, pelo sistema. No eSocial, um
   4xx costuma ser erro: pode ser o evento já aceito antes. A Vitória também confere.
3. **A fila de eventos ainda a gerar** (`bethadba.FOESOCIAL_FILA_EVENTOS_GERAR`, `STATUS`, "Status.
   (1=Pendente/2=Em processamento/3=Concluído/4=Em espera)"), contada numa consulta de exploração, sem rascunho:
   - no corte das empresas do `jornadas.sql`, 103 pendentes em 24 empresas, 56 criados há mais de 2 dias;
   - em todas as empresas do Domínio, 105 em 25 empresas e 58. O rascunho não conta: a fila fala de "gerados e sem retorno". Pode ser outra coluna, "a gerar há mais de 2
   dias".
4. **A empresa que só tem o `esocial_ultimo_aceito`.**
   - Com algum aceito no mês, a data é sempre do mês do dia e repete a contagem. Ela só diz algo novo na empresa sem
     aceito no mês, e justo essa fica sem linha.
   - Com `OR cnt.esocial_ultimo_aceito IS NOT NULL`, o arquivo passa de 46 a 101 empresas (contado).
   - 22 delas têm o último aceito antes de novembro e nada no mês: pode ser a empresa sem empregado, ou um aviso de
     "sem eSocial aceito há N dias".
   - O outro caminho: tirar a coluna do contrato.
5. **O S-1299 da filial fecha pela matriz**: a regra do vigia precisa olhar a raiz do CNPJ.

## 5. A revisão independente (item 5.1)
Duas rodadas, as duas com cada achado conferido por outro revisor antes de mudar. A primeira revisou os rascunhos e o
DUVIDAS. A segunda revisou as correções da primeira.

### A primeira
**Como foi:** três leitores, cada um com uma lente: o SQL e as contas, a privacidade e as regras da fila, e o
cumprimento da fila. Nenhum consultou o Domínio, e os números eram os de 09/12. **31 achados**, cada um conferido por
outro revisor: **27 confirmados e 4 derrubados.** Os confirmados foram aplicados, os rascunhos rodaram de novo com o
mesmo dia e os números acima são os de depois.

**Mudaram o SQL:**
- **o dia do afastamento** conta a partir de 1 (`DATEDIFF` + 1). Antes, o 16º dia caía no `afast_10_a_15`;
- **as linhas emendadas de doença** contam desde a primeira (a consulta recursiva). A medida pedida pela revisão mostrou
  74 em 303. O aberto de "Novo afast." passou de "menos de 10 dias" pro `afast_longos`, e as 7 empresas da conferência
  passaram a bater;
- **a programação de férias**: sem cálculo é o código sem nenhuma linha calculada, e o início tem de ser do dia em
  diante. Nenhum número mudou;
- **a conferência (c) das férias**: os mesmos 12 meses fechados dos dois lados, com o corte das empresas. Passou de 41
  batem e 2 diferem pra 38 batem, 1 difere e 1 só com o gozo;
- **a experiência**: a prorrogação sem a data usa o fim do primeiro mais os dias (nenhum caso); o "admitido há 90 dias
  ou mais" conta o 91º dia; duas contagens novas da prorrogação;
- **o eSocial**: o "depois" pela conclusão e não pelo código da linha; a janela também pelo dia da conclusão; o corte
  das empresas na contagem por evento. Nenhum número do arquivo mudou; o `sem_volta` da empresa fora do corte saiu;
- **os dias das férias** com o `COALESCE` (são "não nulo" no catálogo: só proteção).

**Mudaram só o texto:**
- os cabeçalhos dos rascunhos (o "Fora:", a raiz do CNPJ);
- a base de cada número (o corte, os ativos);
- as descrições do catálogo de todas as colunas usadas;
- a tabela inteira dos tipos de afastamento;
- de onde vem cada texto da tabela de situação do eSocial;
- os itens novos do "Pra decidir": o dado de saúde, a data que some do arquivo, a volta depois de uma folga e o que
  é "recusado".

**Pra Vitória**, a lista por empresa da conferência das férias e da experiência foi pro arquivo do PC (na segunda
rodada, ela ganhou o rascunho próprio, abaixo).

**Os 4 derrubados:**
- o registro de progresso vazio (dois achados, um de cada lente) e a seção 5 em branco: são o andamento normal no meio
  da revisão. O registro é do item 5.4;
- as contagens por mês do `ferias_proximo_fim`, que pareciam não ter rascunho: são só do escritório inteiro, sem
  empresa, e a cópia sem o filtro está descrita acima.

### A segunda (a conferência das correções)
**Como foi:** três leitores de novo, cada um com uma lente: o SQL depois das correções, a privacidade e a coerência
entre o DUVIDAS e o SQL. **27 achados, 22 confirmados e 5 derrubados.** Os confirmados foram aplicados, os 12
rascunhos rodaram de novo com o dia 09/12, e nenhum dos números por empresa mudou. Antes de mudar, as medidas pedidas
foram contadas:
- as linhas de doença sobrepostas e as anteriores sem fim: nenhuma;
- os tipos da `FOFERIAS_GOZO`: só há do 1 ao 4;
- o mês do cálculo dos gozos: nenhum só no mês anterior;
- a fila de eventos a gerar, no corte.

**Mudaram o SQL:**
- **a volta e a emendada contam só a linha imediatamente anterior**, pelo começo. Antes, a continuação de uma cadeia
  emendada contava também como volta da linha de antes dela. As voltas passaram de 79 pra 54, e a tabela dos pares
  passou a somar o mesmo que a conferência;
- **o cálculo adiante das férias**: só os tipos 1, 2 e 4 e até o fim do concessivo, como a conferência;
- **a programação e o aviso**: com o aviso, valem a data e os dias dele (o aviso pode ter mudado a data);
- **o fim do último período da experiência**: o mais tarde entre o primeiro e a prorrogação. A prorrogação com a data
  errada, antes do fim do primeiro, não conta o empregado duas vezes;
- **o pendente do eSocial** exige o não validado, e a contagem por evento olha só os não validados;
- **a cadeia** volta até 50 linhas (antes, 100, o limite padrão do SQL Anywhere);
- **a lista por empresa pra Vitória** ganhou o rascunho próprio, `dp_conferencia_empresas.sql`: o código da empresa e
  contagens, sem empregado nem data. O arquivo do PC é gerado por ele, `C:\ponte-dominio\prazos_dp_conferencia_empresas.txt`,
  e a versão anterior do arquivo foi apagada (tinha só o código da empresa e contagens).

**Mudaram só o texto:**
- os cabeçalhos com as tabelas e o "Fora:" que faltavam (as cadeias, os tipos, a conferência dos afastamentos, os tipos
  do eSocial, a conferência da experiência);
- as descrições do catálogo das colunas de junção;
- o mês do cálculo das férias refeito com o corte (a primeira contagem estava mal lida);
- o "14 a 23" das empresas sem a data trocado pelo número contado (17);
- a fórmula do `LIMITE_PARA_GOZO` igual nos dois lugares;
- o "aberto no dia" (a partir do dia, não depois);
- a exceção da `reaberta`, sem corte;
- a base da fila de eventos a gerar.

**Os 5 derrubados:**
- o `ferias_proximo_fim` sair como data e hora: a ponte já transforma em data;
- o "14 a 23" (de outra lente): era um intervalo certo antes da contagem. Trocado mesmo assim pelo número contado,
  pelo achado que ficou;
- as colunas "só na exploração" com a descrição do catálogo: são das mesmas tabelas que os rascunhos usam e sustentam
  as conclusões;
- o `so_calculo` da conferência (c) sem número: o texto já o dá (0);
- a janela do recusado do eSocial sem teto: a fila pede o mês do dia e o anterior, não "até o dia".
