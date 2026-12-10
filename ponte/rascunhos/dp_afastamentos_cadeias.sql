-- dp_afastamentos_cadeias.sql (rascunho da fila de 10/12/2026, DP: como o mesmo afastamento por doença ou acidente é
-- lançado em mais de uma linha). Uma linha por par de tipos (o da linha imediatamente anterior, pelo começo, e o da
-- seguinte, do mesmo empregado): nada por empresa, nada de pessoa. Um parâmetro: o dia da leitura (date): as linhas
-- começadas até o dia, de todo o histórico, nas empresas do corte do jornadas.sql (todos os empregados). Os tipos de
-- doença e acidente, como o dp_afastamentos.sql. Cada linha entra em um par só: a soma das emendadas e das voltas
-- bate com o doenca_emendada e o doenca_volta_60 do dp_afastamentos_conferencia.sql.
-- Tabela: bethadba.FOAFASTAMENTOS (DATA_REAL, DATA_FIM, I_AFASTAMENTOS; CODI_EMP e I_EMPREGADOS só no join); o corte
-- das empresas, como o jornadas.sql (bethadba.fobasesserv, bethadba.geempre).
-- emendadas: a anterior termina no dia do começo da seguinte ou na véspera (a mesma doença em linhas: o dp_afastamentos
--   conta desde a primeira).
-- volta_2_a_60: a anterior termina de 2 a 60 dias antes do começo da seguinte (a volta pela mesma doença, se for a
--   mesma: o dp_afastamentos conta a seguinte sozinha).
-- Fora: a anterior ainda aberta (sem DATA_FIM) ou terminada mais de 60 dias antes; a sobreposta (termina depois do
--   começo da seguinte; nenhuma em 09/12/2026); as linhas começadas depois do dia; os tipos que não são de doença ou
--   acidente.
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
d AS (
    SELECT a.CODI_EMP AS codi_emp, a.I_EMPREGADOS AS i_empregados, a.DATA_REAL AS ini, a.DATA_FIM AS fim,
           a.I_AFASTAMENTOS AS tipo
      FROM bethadba.FOAFASTAMENTOS a, mm
     WHERE a.I_AFASTAMENTOS IN (3, 6, 10, 12, 17, 18, 37, 38, 42, 43, 44, 45, 49, 50, 51, 54, 55, 56,
                                61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 72, 73,
                                81, 82, 83, 84, 85, 86, 87, 88)
       AND a.DATA_REAL <= mm.hoje
       AND a.CODI_EMP IN (SELECT x.codi_emp FROM empresas x)
)
SELECT x.tipo_ant, x.tipo_seg, SUM(x.emendada) AS emendadas, SUM(x.volta) AS volta_2_a_60
  FROM (SELECT a.tipo AS tipo_ant, b.tipo AS tipo_seg,
               CASE WHEN a.fim BETWEEN DATEADD(day, -1, b.ini) AND b.ini THEN 1 ELSE 0 END AS emendada,
               CASE WHEN a.fim BETWEEN DATEADD(day, -60, b.ini) AND DATEADD(day, -2, b.ini) THEN 1 ELSE 0 END AS volta
          FROM d a, d b
         WHERE a.codi_emp = b.codi_emp AND a.i_empregados = b.i_empregados AND a.ini < b.ini
           AND a.fim BETWEEN DATEADD(day, -60, b.ini) AND b.ini
           AND NOT EXISTS (SELECT 1 FROM d c WHERE c.codi_emp = b.codi_emp AND c.i_empregados = b.i_empregados
                            AND c.ini > a.ini AND c.ini < b.ini)) x
 GROUP BY x.tipo_ant, x.tipo_seg
 ORDER BY 3 DESC, 4 DESC
