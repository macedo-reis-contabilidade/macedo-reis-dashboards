-- dp_ferias_conferencia.sql (rascunho da fila de 10/12/2026, DP: a conferência das férias dentro do Domínio). Uma linha
-- só, do escritório inteiro: nada por empresa. Um parâmetro: o dia da leitura (date). Os ativos e o corte das empresas,
-- como o dp_ferias.sql e o jornadas.sql, no (a) e no (b); o (c) só com o corte das empresas, de todos os empregados
-- (as férias de quem saiu depois também têm o cálculo).
-- (a) sem_periodo_1_ano: os ativos com mais de um ano de casa sem nenhum período aquisitivo completo
--     (bethadba.FOFERIAS_AQUISITIVOS com o fim antes do dia).
-- (b) acumulo_2_periodos e acumulo_empresas: os ativos com dois períodos completos ou mais com saldo de dias (o direito
--     menos os gozados e o abono), fora os perdidos (SITUACAO 4 e 5), e em quantas empresas.
-- (c) as férias gozadas nos 12 meses fechados antes do mês do dia (bethadba.FOFERIAS_GOZO, os cálculos individual,
--     coletivo e manual, TIPO 1, 2 e 4, pelo mês do início) contra os cálculos de férias da bethadba.fobasesserv (o
--     tipo_process 60 e 61, fora a simulação, pela competência — que no 60 nem sempre é o dia 1º, por isso a janela é
--     por mês —, nos mesmos 12 meses; o cálculo do mês do dia fica de fora), em empregados distintos por empresa:
--     quantas empresas têm o mesmo número nos dois, quantas diferem, e quantas só têm um dos dois. Sobra a parte do 61
--     (a de cada mês) de férias que começaram no mês antes da janela e terminam no primeiro mês dela: entra só no
--     cálculo. Em 09/12/2026, nenhum gozo da janela tinha o 60 só no mês anterior ao do início.
WITH p AS (SELECT CAST(? AS DATE) AS hoje),
mm AS (SELECT p.hoje, YMD(YEAR(p.hoje), MONTH(p.hoje), 1) AS ini,
              DATEADD(day, -1, DATEADD(month, 1, YMD(YEAR(p.hoje), MONTH(p.hoje), 1))) AS fim,
              DATEADD(month, -12, YMD(YEAR(p.hoje), MONTH(p.hoje), 1)) AS ini12 FROM p),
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
    SELECT e.codi_emp, e.i_empregados,
           CASE WHEN e.emprego_ant IN (2, 3, 4) AND e.data_transf > e.admissao
                THEN e.data_transf ELSE e.admissao END AS inicio
      FROM bethadba.foempregados e, mm
     WHERE COALESCE(e.CATEGORIA_ESOCIAL_EMPREGADO, e.CATEGORIA_ESOCIAL) BETWEEN 101 AND 111
       AND (CASE WHEN e.emprego_ant IN (2, 3, 4) AND e.data_transf > e.admissao
                 THEN e.data_transf ELSE e.admissao END) <= mm.hoje
       AND NOT EXISTS (SELECT 1 FROM bethadba.forescisoes r
                        WHERE r.codi_emp = e.codi_emp AND r.i_empregados = e.i_empregados
                          AND r.tipo = 1 AND r.demissao <= mm.hoje)
       AND e.codi_emp IN (SELECT x.codi_emp FROM empresas x)
),
acum AS (
    SELECT a.CODI_EMP AS codi_emp, a.I_EMPREGADOS AS i_empregados, COUNT(*) AS periodos
      FROM bethadba.FOFERIAS_AQUISITIVOS a, mm
     WHERE a.DATA_FIM < mm.hoje AND a.SITUACAO NOT IN (4, 5)
       AND a.DIAS_DIREITO - COALESCE(a.DIAS_GOZADOS, 0) - COALESCE(a.DIAS_ABONO, 0) > 0
       AND EXISTS (SELECT 1 FROM emp WHERE emp.codi_emp = a.CODI_EMP AND emp.i_empregados = a.I_EMPREGADOS)
     GROUP BY a.CODI_EMP, a.I_EMPREGADOS
    HAVING COUNT(*) >= 2
),
gozo AS (
    SELECT z.CODI_EMP AS codi_emp, COUNT(DISTINCT z.I_EMPREGADOS) AS n
      FROM bethadba.FOFERIAS_GOZO z, mm
     WHERE z.TIPO IN (1, 2, 4) AND z.GOZO_INICIO >= mm.ini12 AND z.GOZO_INICIO < mm.ini
       AND z.CODI_EMP IN (SELECT x.codi_emp FROM empresas x)
     GROUP BY z.CODI_EMP
),
fer AS (
    SELECT b.codi_emp, COUNT(DISTINCT b.i_empregados) AS n
      FROM bethadba.fobasesserv b, mm
     WHERE b.tipo_process IN (60, 61) AND b.simulacao = 0
       AND b.competencia >= mm.ini12 AND b.competencia < mm.ini
       AND b.codi_emp IN (SELECT x.codi_emp FROM empresas x)
     GROUP BY b.codi_emp
),
cmp AS (
    SELECT COALESCE(g.codi_emp, f.codi_emp) AS codi_emp, g.n AS n_gozo, f.n AS n_calculo
      FROM gozo g FULL OUTER JOIN fer f ON f.codi_emp = g.codi_emp
)
SELECT (SELECT COUNT(*) FROM emp, mm WHERE emp.inicio <= DATEADD(year, -1, mm.hoje)
          AND NOT EXISTS (SELECT 1 FROM bethadba.FOFERIAS_AQUISITIVOS a
                           WHERE a.CODI_EMP = emp.codi_emp AND a.I_EMPREGADOS = emp.i_empregados
                             AND a.DATA_FIM < mm.hoje)) AS sem_periodo_1_ano,
       (SELECT COUNT(*) FROM acum) AS acumulo_2_periodos,
       (SELECT COUNT(DISTINCT codi_emp) FROM acum) AS acumulo_empresas,
       (SELECT COUNT(*) FROM cmp WHERE n_gozo = n_calculo) AS empresas_batem,
       (SELECT COUNT(*) FROM cmp WHERE n_gozo <> n_calculo) AS empresas_diferem,
       (SELECT COUNT(*) FROM cmp WHERE n_calculo IS NULL) AS so_gozo,
       (SELECT COUNT(*) FROM cmp WHERE n_gozo IS NULL) AS so_calculo
  FROM p
