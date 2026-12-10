-- dp_afastamentos_tipos.sql (rascunho da fila de 10/12/2026, DP: as contagens do escritório inteiro dos afastamentos
-- abertos). Uma linha por tipo de afastamento (o código e a descrição da tabela do Domínio): nada por empresa. Um
-- parâmetro: o dia da leitura (date). Os ativos, o corte das empresas e os abertos, como o dp_afastamentos.sql (aqui
-- cada afastamento aberto conta, mesmo dois do mesmo empregado, cada um pelo próprio DATA_REAL, sem a cadeia emendada).
-- Tabelas: bethadba.FOAFASTAMENTOS (DATA_REAL, DATA_FIM, I_AFASTAMENTOS; CODI_EMP e I_EMPREGADOS só no join) e
-- bethadba.FOAFASTAMENTOS_TIPOS ("TIPOS DE AFASTAMENTOS": DESCRICAO); os ativos e o corte, como o jornadas.sql
-- (bethadba.foempregados, bethadba.forescisoes, bethadba.fobasesserv, bethadba.geempre).
-- Fora: os tipos 1, 8, 9, 23, 52 e 53; o afastamento terminado antes do dia; o de quem não é ativo.
-- Por faixa do dia do afastamento (o DATA_REAL é o 1º dia: DATEDIFF + 1): até o 15º, do 16º ao 45º, do 46º ao 180º e
-- do 181º em diante; e em quantas empresas.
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
ab AS (
    SELECT a.CODI_EMP AS codi_emp, a.I_AFASTAMENTOS AS tipo, DATEDIFF(day, a.DATA_REAL, mm.hoje) + 1 AS dias
      FROM bethadba.FOAFASTAMENTOS a, mm
     WHERE a.DATA_REAL <= mm.hoje
       AND (a.DATA_FIM IS NULL OR a.DATA_FIM >= mm.hoje)
       AND a.I_AFASTAMENTOS NOT IN (1, 8, 9, 23, 52, 53)
       AND EXISTS (SELECT 1 FROM emp WHERE emp.codi_emp = a.CODI_EMP AND emp.i_empregados = a.I_EMPREGADOS)
)
SELECT ab.tipo, (SELECT TRIM(t.DESCRICAO) FROM bethadba.FOAFASTAMENTOS_TIPOS t WHERE t.I_AFASTAMENTOS = ab.tipo) AS descricao,
       COUNT(*) AS abertos, COUNT(DISTINCT ab.codi_emp) AS empresas,
       SUM(CASE WHEN ab.dias <= 15 THEN 1 ELSE 0 END) AS ate_15,
       SUM(CASE WHEN ab.dias BETWEEN 16 AND 45 THEN 1 ELSE 0 END) AS de_16_a_45,
       SUM(CASE WHEN ab.dias BETWEEN 46 AND 180 THEN 1 ELSE 0 END) AS de_46_a_180,
       SUM(CASE WHEN ab.dias > 180 THEN 1 ELSE 0 END) AS mais_180
  FROM ab
 GROUP BY ab.tipo
 ORDER BY ab.tipo
