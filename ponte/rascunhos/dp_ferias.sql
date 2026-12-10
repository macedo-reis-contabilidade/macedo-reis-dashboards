-- dp_ferias.sql (rascunho da fila de 10/12/2026, os prazos do DP: as férias que vencem; a ponte não lê esta pasta).
-- A foto do dia: uma linha por empresa, já somada, só das empresas com algum número maior que zero (a ponte põe o 0
-- nas outras). Um parâmetro: o dia da leitura (date). Só contagens: quantos, nunca quem.
-- Tabelas: bethadba.FOFERIAS_AQUISITIVOS ("CADASTRO DE PERIODOS ARQUISITIVOS": DATA_FIM, SITUACAO, DIAS_DIREITO,
-- DIAS_GOZADOS, DIAS_ABONO), bethadba.FOFERIAS_PROGRAMACAO ("PROGRAMAÇÃO E AVISO DE FERIAS": I_FERIAS_PROGRAMACAO, TIPO,
-- GOZO_INICIO, DIAS_GOZO, DIAS_ABONO, I_FERIAS_GOZO) e bethadba.FOFERIAS_GOZO ("CONTROLE DE GOZO DE FERIAS":
-- GOZO_INICIO, TIPO); os ativos e o corte das empresas, como o jornadas.sql (bethadba.foempregados, bethadba.forescisoes,
-- bethadba.fobasesserv, bethadba.geempre). Os dias (de direito, gozados, de abono e de gozo) são "não nulo" no catálogo;
-- o vazio, se vier, conta como 0.
-- O período: completo (o fim do aquisitivo antes do dia), fora o perdido (SITUACAO 4, o afastamento pela previdência
--   por mais de 180 dias, CLT art. 133; e 5, mais de 32 faltas, art. 130: os dois com os dias de direito zerados).
-- O fim do concessivo: o fim do aquisitivo mais 12 meses (CLT art. 134). O Domínio não guarda o fim do concessivo: o
--   LIMITE_PARA_GOZO dele é o último dia pra começar o saldo (o fim do concessivo menos o saldo mais 1).
-- O saldo: os dias de direito menos os gozados e o abono. As férias calculadas, mesmo com o início depois do dia, já
--   estão nos gozados. Marcadas: a programação ainda sem cálculo (nenhuma linha do mesmo código com o I_FERIAS_GOZO)
--   com o início do dia em diante e até o fim do concessivo; a programação e o aviso das mesmas férias (TIPO 1 e 2, o
--   mesmo código) contam uma vez: com o aviso, valem a data e os dias dele; sem ele, os da programação. A que começou antes do dia e não foi calculada não conta (as férias não saíram, ou o
--   Domínio ficou pra trás): o período segue como falta. Falta: o saldo maior que os dias marcados (férias em partes:
--   conta enquanto sobrar saldo, art. 134, § 1º).
-- ferias_vencem_60 e ferias_vencem_30: os ativos com o fim do concessivo do dia até o dia mais 60 (ou 30) e falta.
-- ferias_vencidas: os ativos com o fim do concessivo antes do dia e falta (as em dobro, art. 137).
-- ferias_marcadas_60: os ativos com o fim do concessivo nos 60 dias e as férias em ordem por marcação: a programação
--   sem cálculo ou o cálculo (FOFERIAS_GOZO, os TIPO 1, 2 e 4: individual, coletivo e manual, como a conferência) com o
--   início do dia até o fim do concessivo, sem saldo que falte.
-- ferias_proximo_fim: o menor fim de concessivo, do dia em diante, entre os períodos que faltam (o dia do aviso; os
--   já vencidos estão no ferias_vencidas). Só sai na empresa com algum dos quatro números maior que zero: a data em até
--   60 dias sempre vem com o ferias_vencem_60.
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
                    MAX(COALESCE(q.DIAS_GOZO, 0) + COALESCE(q.DIAS_ABONO, 0))) AS dias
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
                        AND g.inicio <= DATEADD(month, 12, a.DATA_FIM)), 0) AS marcados,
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
cnt AS (
    SELECT per.codi_emp,
           COUNT(DISTINCT CASE WHEN per.saldo > per.marcados AND per.fim_conc BETWEEN mm.hoje AND DATEADD(day, 60, mm.hoje)
                               THEN per.i_empregados END) AS ferias_vencem_60,
           COUNT(DISTINCT CASE WHEN per.saldo > per.marcados AND per.fim_conc BETWEEN mm.hoje AND DATEADD(day, 30, mm.hoje)
                               THEN per.i_empregados END) AS ferias_vencem_30,
           COUNT(DISTINCT CASE WHEN per.saldo > per.marcados AND per.fim_conc < mm.hoje
                               THEN per.i_empregados END) AS ferias_vencidas,
           COUNT(DISTINCT CASE WHEN per.saldo <= per.marcados AND (per.marcados > 0 OR per.calculada_adiante = 1)
                                    AND per.fim_conc BETWEEN mm.hoje AND DATEADD(day, 60, mm.hoje)
                               THEN per.i_empregados END) AS ferias_marcadas_60,
           MIN(CASE WHEN per.saldo > per.marcados AND per.fim_conc >= mm.hoje THEN per.fim_conc END) AS ferias_proximo_fim
      FROM per, mm
     GROUP BY per.codi_emp
)
SELECT cnt.codi_emp AS codigo, cnt.ferias_vencem_60, cnt.ferias_vencem_30, cnt.ferias_vencidas, cnt.ferias_marcadas_60,
       cnt.ferias_proximo_fim
  FROM cnt
 WHERE cnt.ferias_vencem_60 > 0 OR cnt.ferias_vencidas > 0 OR cnt.ferias_marcadas_60 > 0
 ORDER BY cnt.codi_emp
