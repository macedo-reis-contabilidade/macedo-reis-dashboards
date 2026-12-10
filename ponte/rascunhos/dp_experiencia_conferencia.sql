-- dp_experiencia_conferencia.sql (rascunho da fila de 10/12/2026, DP: a conferência do contrato de experiência dentro
-- do Domínio). Só contagens do escritório inteiro, uma linha por prazo (os dias do 1º período e da prorrogação): nada
-- por empresa. Um parâmetro: o dia da leitura (date). Os ativos, o corte das empresas e as regras, como o
-- dp_experiencia.sql (o fim do último período é o mais tarde entre o fim do 1º e o da prorrogação). Tabela:
-- bethadba.foempregados ("Empregados - Cadastro": contr_exper, QUANTIDADE_DIAS_CONTRATO_EXPERIENCIA,
-- QUANTIDADE_DIAS_PRORROGACAO_CONTRATO_EXPERIENCIA, fim_praz_det, pro_praz_det, admissao); os ativos e o corte das
-- empresas, como o jornadas.sql (bethadba.forescisoes, bethadba.fobasesserv, bethadba.geempre).
-- em_experiencia e empresas: os ativos em experiência no dia, com esse prazo, e em quantas empresas.
-- admitido_mais_90: deles, os admitidos há 90 dias ou mais: no dia, o contrato já passa de 90 dias, contado o dia da
--   admissão como no fim_praz_det (art. 445).
-- soma_mais_90: os cadastros (com contr_exper 1, ativos, em experiência ou não) com o 1º e a prorrogação somando mais de
--   90 dias.
-- vencida_total e vencida_30_dias: os de contr_exper 1 com o fim do último período antes do dia, sem rescisão; e,
--   deles, os com o fim nos 30 dias antes do dia (a janela que o vigia pode usar).
-- prorrogacao_sem_data: os com os dias da prorrogação e sem o pro_praz_det (o rascunho usa o fim do 1º mais os dias);
-- prorrogacao_data_diferente: os com o pro_praz_det diferente do fim do 1º mais os dias da prorrogação (vale a data).
-- Fora, como no dp_experiencia.sql: o cadastro com contr_exper 1 e sem o fim_praz_det (também no soma_mais_90).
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
emp0 AS (
    SELECT e.codi_emp, e.admissao AS adm, mm.hoje,
           e.fim_praz_det AS fim1, e.pro_praz_det AS fim2_cad,
           COALESCE(e.pro_praz_det,
                    CASE WHEN COALESCE(e.QUANTIDADE_DIAS_PRORROGACAO_CONTRATO_EXPERIENCIA, 0) > 0
                         THEN DATEADD(day, e.QUANTIDADE_DIAS_PRORROGACAO_CONTRATO_EXPERIENCIA, e.fim_praz_det) END) AS fim2,
           COALESCE(e.QUANTIDADE_DIAS_CONTRATO_EXPERIENCIA, 0) AS d1,
           COALESCE(e.QUANTIDADE_DIAS_PRORROGACAO_CONTRATO_EXPERIENCIA, 0) AS d2
      FROM bethadba.foempregados e, mm
     WHERE e.contr_exper = 1
       AND e.fim_praz_det IS NOT NULL
       AND COALESCE(e.CATEGORIA_ESOCIAL_EMPREGADO, e.CATEGORIA_ESOCIAL) BETWEEN 101 AND 111
       AND (CASE WHEN e.emprego_ant IN (2, 3, 4) AND e.data_transf > e.admissao
                 THEN e.data_transf ELSE e.admissao END) <= mm.hoje
       AND NOT EXISTS (SELECT 1 FROM bethadba.forescisoes r
                        WHERE r.codi_emp = e.codi_emp AND r.i_empregados = e.i_empregados
                          AND r.tipo = 1 AND r.demissao <= mm.hoje)
       AND e.codi_emp IN (SELECT x.codi_emp FROM empresas x)
),
emp AS (
    SELECT emp0.*, CASE WHEN emp0.fim2 > emp0.fim1 THEN emp0.fim2 ELSE emp0.fim1 END AS fim_ultimo
      FROM emp0
)
SELECT CAST(d1 AS VARCHAR(5)) || ' + ' || CAST(d2 AS VARCHAR(5)) AS prazo,
       SUM(CASE WHEN fim_ultimo >= hoje THEN 1 ELSE 0 END) AS em_experiencia,
       COUNT(DISTINCT CASE WHEN fim_ultimo >= hoje THEN codi_emp END) AS empresas,
       SUM(CASE WHEN fim_ultimo >= hoje AND adm <= DATEADD(day, -90, hoje) THEN 1 ELSE 0 END) AS admitido_mais_90,
       SUM(CASE WHEN d1 + d2 > 90 THEN 1 ELSE 0 END) AS soma_mais_90,
       SUM(CASE WHEN fim_ultimo < hoje THEN 1 ELSE 0 END) AS vencida_total,
       SUM(CASE WHEN fim_ultimo < hoje AND fim_ultimo >= DATEADD(day, -30, hoje) THEN 1 ELSE 0 END) AS vencida_30_dias,
       SUM(CASE WHEN d2 > 0 AND fim2_cad IS NULL THEN 1 ELSE 0 END) AS prorrogacao_sem_data,
       SUM(CASE WHEN fim2_cad IS NOT NULL AND fim2_cad <> DATEADD(day, d2, fim1) THEN 1 ELSE 0 END) AS prorrogacao_data_diferente
  FROM emp
 GROUP BY d1, d2
 ORDER BY 2 DESC, 6 DESC
