-- dp_ferias.sql (versão 6 do pacote, 10/12/2026, os prazos do DP no vigia): as férias que vencem. A foto do dia, uma
-- vez por rodada: uma linha por empresa, já somada, só das empresas com algum número maior que zero (o sistema põe o 0
-- nas outras). Um parâmetro: o dia da leitura (date). Só contagens e uma data: quantos, nunca quem. Escrita pelo
-- pedreiro na fila de 10/12/2026 (o rascunho e os números em docs/FILA-CODE-2026-12-10-DP-DUVIDAS.md); o aviso pelo
-- limite de gozo foi a decisão do Samuel, no mesmo dia.
-- Tabelas: bethadba.FOFERIAS_AQUISITIVOS ("CADASTRO DE PERIODOS ARQUISITIVOS": DATA_FIM, SITUACAO, DIAS_DIREITO,
-- DIAS_GOZADOS, DIAS_ABONO), bethadba.FOFERIAS_PROGRAMACAO ("PROGRAMAÇÃO E AVISO DE FERIAS": I_FERIAS_PROGRAMACAO, TIPO,
-- GOZO_INICIO, DIAS_GOZO, DIAS_ABONO, I_FERIAS_GOZO) e bethadba.FOFERIAS_GOZO ("CONTROLE DE GOZO DE FERIAS":
-- GOZO_INICIO, TIPO); os ativos e o corte das empresas, como o jornadas.sql (bethadba.foempregados, bethadba.forescisoes,
-- bethadba.fobasesserv, bethadba.geempre). Os dias (de direito, gozados, de abono e de gozo) são "não nulo" no catálogo;
-- o vazio, se vier, conta como 0.
-- O período: completo (o fim do aquisitivo antes do dia), fora o perdido (SITUACAO 4, o afastamento pela previdência
--   por mais de 180 dias, CLT art. 133; e 5, mais de 32 faltas, art. 130: os dois com os dias de direito zerados).
-- O fim do concessivo: o fim do aquisitivo mais 12 meses (CLT art. 134). O Domínio não guarda o fim do concessivo.
-- O saldo: os dias de direito menos os gozados e o abono. As férias calculadas, mesmo com o início depois do dia, já
--   estão nos gozados. Marcadas: a programação ainda sem cálculo (nenhuma linha do mesmo código com o I_FERIAS_GOZO)
--   com o início do dia em diante e o último dia de gozo até o fim do concessivo (a que termina depois dele deixa dias
--   em dobro, art. 137, e não vale como marcada); a programação e o aviso das mesmas férias (TIPO 1 e 2, o mesmo código)
--   contam uma vez: com o aviso, valem a data e os dias dele; sem ele, os da programação. A que começou antes do dia e
--   não foi calculada não conta (as férias não saíram, ou o Domínio ficou pra trás): o período segue como falta.
-- Falta: o saldo menos os dias marcados, maior que zero (férias em partes: conta enquanto sobrar saldo, art. 134, § 1º).
-- O limite: o último dia pra começar os dias que faltam sem a dobra — o fim do concessivo menos a falta, mais 1 (a
--   conta do LIMITE_PARA_GOZO do Domínio, que bate em 1.811 dos 1.813 períodos sem nada gozado).
-- ferias_vencem_60 e ferias_vencem_30: os ativos com falta, o concessivo ainda aberto (o fim do dia em diante) e o
--   limite até o dia mais 60 (ou 30) — o limite que já passou conta aqui: ainda dá pra conceder, com parte em dobro.
-- ferias_vencidas: os ativos com falta e o fim do concessivo antes do dia (as em dobro, art. 137).
-- ferias_marcadas_60: os ativos com o fim do concessivo nos 60 dias e as férias em ordem por marcação: a programação
--   sem cálculo ou o cálculo (FOFERIAS_GOZO, os TIPO 1, 2 e 4: individual, coletivo e manual) com o início do dia até o
--   fim do concessivo, sem falta.
-- ferias_proximo_limite: o menor limite entre os períodos com falta e o concessivo aberto (o dia do aviso; os já
--   vencidos estão no ferias_vencidas). Só sai na empresa com algum dos quatro números maior que zero.
-- Fora: o período ainda incompleto; a dilatação do concessivo por afastamento (parâmetro do Domínio, não lido).
WITH p AS (SELECT CAST(? AS DATE) AS hoje),
mm AS (SELECT p.hoje, YMD(YEAR(p.hoje), MONTH(p.hoje), 1) AS ini,
              DATEADD(day, -1, DATEADD(month, 1, YMD(YEAR(p.hoje), MONTH(p.hoje), 1))) AS fim FROM p),
calc AS (
    SELECT b.codi_emp
      FROM bethadba.fobasesserv b, mm
     WHERE b.competencia BETWEEN mm.ini AND mm.fim AND b.tipo_process = 11 AND b.simulacao = 0
     GROUP BY b.codi_emp
),
empresas AS (
    SELECT g.codi_emp FROM bethadba.geempre g WHERE UPPER(TRIM(g.stat_emp)) IN ('A', 'M', 'C', 'B')
    UNION
    SELECT c.codi_emp FROM calc c
),
emp AS (
    SELECT e.codi_emp, e.i_empregados
      FROM bethadba.foempregados e, mm
     WHERE COALESCE(e.CATEGORIA_ESOCIAL_EMPREGADO, e.CATEGORIA_ESOCIAL) BETWEEN 101 AND 111
       AND (CASE WHEN e.emprego_ant IN (2, 3, 4) AND e.data_transf > e.admissao
                 THEN e.data_transf ELSE e.admissao END) <= mm.hoje
       AND NOT EXISTS (SELECT 1 FROM bethadba.forescisoes r
                        WHERE r.codi_emp = e.codi_emp AND r.i_empregados = e.i_empregados
                          AND r.tipo = 1 AND r.demissao <= mm.hoje)
       AND e.codi_emp IN (SELECT x.codi_emp FROM empresas x)
),
prog AS (
    SELECT q.CODI_EMP AS codi_emp, q.I_EMPREGADOS AS i_empregados, q.I_FERIAS_AQUISITIVOS AS aquisitivo,
           q.I_FERIAS_PROGRAMACAO AS programacao,
           COALESCE(MAX(CASE WHEN q.TIPO = 2 THEN q.GOZO_INICIO END), MIN(q.GOZO_INICIO)) AS inicio,
           COALESCE(MAX(CASE WHEN q.TIPO = 2 THEN COALESCE(q.DIAS_GOZO, 0) + COALESCE(q.DIAS_ABONO, 0) END),
                    MAX(COALESCE(q.DIAS_GOZO, 0) + COALESCE(q.DIAS_ABONO, 0))) AS dias,
           COALESCE(MAX(CASE WHEN q.TIPO = 2 THEN COALESCE(q.DIAS_GOZO, 0) END),
                    MAX(COALESCE(q.DIAS_GOZO, 0))) AS gozo
      FROM bethadba.FOFERIAS_PROGRAMACAO q
     WHERE q.I_FERIAS_GOZO IS NULL AND q.GOZO_INICIO IS NOT NULL
       AND NOT EXISTS (SELECT 1 FROM bethadba.FOFERIAS_PROGRAMACAO c
                        WHERE c.CODI_EMP = q.CODI_EMP AND c.I_EMPREGADOS = q.I_EMPREGADOS
                          AND c.I_FERIAS_AQUISITIVOS = q.I_FERIAS_AQUISITIVOS
                          AND c.I_FERIAS_PROGRAMACAO = q.I_FERIAS_PROGRAMACAO
                          AND c.I_FERIAS_GOZO IS NOT NULL)
     GROUP BY q.CODI_EMP, q.I_EMPREGADOS, q.I_FERIAS_AQUISITIVOS, q.I_FERIAS_PROGRAMACAO
),
per AS (
    SELECT a.CODI_EMP AS codi_emp, a.I_EMPREGADOS AS i_empregados,
           DATEADD(month, 12, a.DATA_FIM) AS fim_conc,
           a.DIAS_DIREITO - COALESCE(a.DIAS_GOZADOS, 0) - COALESCE(a.DIAS_ABONO, 0) AS saldo,
           COALESCE((SELECT SUM(g.dias) FROM prog g
                      WHERE g.codi_emp = a.CODI_EMP AND g.i_empregados = a.I_EMPREGADOS
                        AND g.aquisitivo = a.I_FERIAS_AQUISITIVOS
                        AND g.inicio >= mm.hoje
                        AND DATEADD(day, g.gozo - 1, g.inicio) <= DATEADD(month, 12, a.DATA_FIM)), 0) AS marcados,
           CASE WHEN EXISTS (SELECT 1 FROM bethadba.FOFERIAS_GOZO z, mm
                              WHERE z.CODI_EMP = a.CODI_EMP AND z.I_EMPREGADOS = a.I_EMPREGADOS
                                AND z.I_FERIAS_AQUISITIVOS = a.I_FERIAS_AQUISITIVOS AND z.TIPO IN (1, 2, 4)
                                AND z.GOZO_INICIO >= mm.hoje AND z.GOZO_INICIO <= DATEADD(month, 12, a.DATA_FIM))
                THEN 1 ELSE 0 END AS calculada_adiante
      FROM bethadba.FOFERIAS_AQUISITIVOS a, mm
     WHERE a.DATA_FIM < mm.hoje
       AND a.SITUACAO NOT IN (4, 5)
       AND a.DIAS_DIREITO > 0
       AND EXISTS (SELECT 1 FROM emp WHERE emp.codi_emp = a.CODI_EMP AND emp.i_empregados = a.I_EMPREGADOS)
),
pf AS (
    SELECT per.codi_emp, per.i_empregados, per.fim_conc, per.marcados, per.calculada_adiante,
           per.saldo - per.marcados AS falta,
           CASE WHEN per.saldo > per.marcados
                THEN DATEADD(day, 1 - (per.saldo - per.marcados), per.fim_conc) END AS limite
      FROM per
),
cnt AS (
    SELECT pf.codi_emp,
           COUNT(DISTINCT CASE WHEN pf.falta > 0 AND pf.fim_conc >= mm.hoje AND pf.limite <= DATEADD(day, 60, mm.hoje)
                               THEN pf.i_empregados END) AS ferias_vencem_60,
           COUNT(DISTINCT CASE WHEN pf.falta > 0 AND pf.fim_conc >= mm.hoje AND pf.limite <= DATEADD(day, 30, mm.hoje)
                               THEN pf.i_empregados END) AS ferias_vencem_30,
           COUNT(DISTINCT CASE WHEN pf.falta > 0 AND pf.fim_conc < mm.hoje
                               THEN pf.i_empregados END) AS ferias_vencidas,
           COUNT(DISTINCT CASE WHEN pf.falta <= 0 AND (pf.marcados > 0 OR pf.calculada_adiante = 1)
                                    AND pf.fim_conc BETWEEN mm.hoje AND DATEADD(day, 60, mm.hoje)
                               THEN pf.i_empregados END) AS ferias_marcadas_60,
           MIN(CASE WHEN pf.falta > 0 AND pf.fim_conc >= mm.hoje THEN pf.limite END) AS ferias_proximo_limite
      FROM pf, mm
     GROUP BY pf.codi_emp
)
SELECT cnt.codi_emp AS codigo, cnt.ferias_vencem_60, cnt.ferias_vencem_30, cnt.ferias_vencidas, cnt.ferias_marcadas_60,
       cnt.ferias_proximo_limite
  FROM cnt
 WHERE cnt.ferias_vencem_60 > 0 OR cnt.ferias_vencidas > 0 OR cnt.ferias_marcadas_60 > 0
 ORDER BY cnt.codi_emp
