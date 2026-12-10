-- dp_afastamentos_conferencia.sql (rascunho da fila de 10/12/2026, DP: a conferência dos afastamentos dentro do
-- Domínio). Uma linha só, do escritório inteiro: nada por empresa. Um parâmetro: o dia da leitura (date). Os ativos, o
-- corte das empresas, os tipos, a cadeia emendada e o dia, como o dp_afastamentos.sql. Tabelas: bethadba.FOAFASTAMENTOS
-- (DATA_REAL, DATA_FIM, I_AFASTAMENTOS; CODI_EMP e I_EMPREGADOS só no join); os ativos e o corte, como o jornadas.sql
-- (bethadba.foempregados, bethadba.forescisoes, bethadba.fobasesserv, bethadba.geempre).
-- A soma das quatro colunas do dp_afastamentos.sql contra o afastados do jornadas.sql (a mesma expressão: o ativo com
-- um afastamento aberto no dia, fora os tipos 1, 8, 9, 23, 52 e 53), empresa por empresa.
-- empresas_com_afastado: as empresas com algum afastado pelo jornadas.sql ou pelas quatro colunas.
-- empresas_batem e empresas_diferem: as que têm o mesmo número nos dois, e as que não.
-- doenca_menos_10: os de doença ou acidente com menos de 10 dias (ficam fora das quatro colunas).
-- abertos_em_cadeia: os de doença ou acidente abertos cujo começo veio de uma linha emendada anterior.
-- Do histórico inteiro das empresas do corte (todos os empregados, os afastamentos começados até o dia), as linhas de
-- doença ou acidente: doenca_linhas; doenca_emendada, as emendadas a uma anterior do mesmo empregado (o fim dela no dia
-- do começo ou na véspera); doenca_volta_60, as com a anterior terminada de 2 a 60 dias antes — nas duas, a anterior é
-- a imediata, pelo começo (sem outra linha de doença começando entre as duas), como no dp_afastamentos_cadeias.sql;
-- novo_sem_anterior, os "Novo afast." (10, 12, 38, 51, 56, 63, 64, 69, 72) sem nenhuma anterior terminada em até 60
-- dias.
-- Fora: os tipos 1, 8, 9, 23, 52 e 53, nos dois lados da comparação.
WITH RECURSIVE p AS (SELECT CAST(? AS DATE) AS hoje),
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
doenca AS (
    SELECT a.CODI_EMP AS codi_emp, a.I_EMPREGADOS AS i_empregados, a.DATA_REAL AS ini, a.DATA_FIM AS fim
      FROM bethadba.FOAFASTAMENTOS a
     WHERE a.I_AFASTAMENTOS IN (3, 6, 10, 12, 17, 18, 37, 38, 42, 43, 44, 45, 49, 50, 51, 54, 55, 56,
                                61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 72, 73,
                                81, 82, 83, 84, 85, 86, 87, 88)
       AND EXISTS (SELECT 1 FROM emp WHERE emp.codi_emp = a.CODI_EMP AND emp.i_empregados = a.I_EMPREGADOS)
),
ab AS (
    SELECT a.CODI_EMP AS codi_emp, a.I_EMPREGADOS AS i_empregados, a.DATA_REAL AS ini,
           CASE WHEN a.I_AFASTAMENTOS IN (3, 6, 10, 12, 17, 18, 37, 38, 42, 43, 44, 45, 49, 50, 51, 54, 55, 56,
                                          61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 72, 73,
                                          81, 82, 83, 84, 85, 86, 87, 88)
                THEN 1 ELSE 0 END AS e_doenca
      FROM bethadba.FOAFASTAMENTOS a, mm
     WHERE a.DATA_REAL <= mm.hoje
       AND (a.DATA_FIM IS NULL OR a.DATA_FIM >= mm.hoje)
       AND a.I_AFASTAMENTOS NOT IN (1, 8, 9, 23, 52, 53)
       AND EXISTS (SELECT 1 FROM emp WHERE emp.codi_emp = a.CODI_EMP AND emp.i_empregados = a.I_EMPREGADOS)
),
cadeia (codi_emp, i_empregados, aberto, ini, nivel) AS (
    SELECT ab.codi_emp, ab.i_empregados, ab.ini, ab.ini, 0
      FROM ab
     WHERE ab.e_doenca = 1
    UNION ALL
    SELECT c.codi_emp, c.i_empregados, c.aberto, d.ini, c.nivel + 1
      FROM cadeia c, doenca d
     WHERE d.codi_emp = c.codi_emp AND d.i_empregados = c.i_empregados
       AND d.ini < c.ini AND d.fim BETWEEN DATEADD(day, -1, c.ini) AND c.ini
       AND c.nivel < 50
),
inicio AS (
    SELECT cadeia.codi_emp, cadeia.i_empregados, cadeia.aberto, MIN(cadeia.ini) AS ini_cadeia
      FROM cadeia
     GROUP BY cadeia.codi_emp, cadeia.i_empregados, cadeia.aberto
),
pess AS (
    SELECT ab.codi_emp, ab.i_empregados, MAX(i.ini_cadeia) AS ini_doenca,
           MAX(CASE WHEN i.ini_cadeia < i.aberto THEN 1 ELSE 0 END) AS em_cadeia
      FROM ab LEFT OUTER JOIN inicio i
             ON i.codi_emp = ab.codi_emp AND i.i_empregados = ab.i_empregados AND i.aberto = ab.ini AND ab.e_doenca = 1
     GROUP BY ab.codi_emp, ab.i_empregados
)
,
quatro AS (
    SELECT pess.codi_emp,
           SUM(CASE WHEN pess.ini_doenca IS NULL OR DATEDIFF(day, pess.ini_doenca, mm.hoje) + 1 >= 10 THEN 1 ELSE 0 END) AS n,
           SUM(CASE WHEN DATEDIFF(day, pess.ini_doenca, mm.hoje) + 1 < 10 THEN 1 ELSE 0 END) AS menos_10,
           SUM(pess.em_cadeia) AS em_cadeia
      FROM pess, mm
     GROUP BY pess.codi_emp
),
jor AS (
    SELECT e.codi_emp, COUNT(*) AS n
      FROM emp e, mm
     WHERE EXISTS (SELECT 1 FROM bethadba.FOAFASTAMENTOS a
                    WHERE a.CODI_EMP = e.codi_emp AND a.I_EMPREGADOS = e.i_empregados
                      AND a.DATA_REAL <= mm.hoje
                      AND (a.DATA_FIM IS NULL OR a.DATA_FIM >= mm.hoje)
                      AND a.I_AFASTAMENTOS NOT IN (1, 8, 9, 23, 52, 53))
     GROUP BY e.codi_emp
),
cmp AS (
    SELECT COALESCE(j.codi_emp, q.codi_emp) AS codi_emp, COALESCE(j.n, 0) AS n_jornadas, COALESCE(q.n, 0) AS n_quatro
      FROM jor j FULL OUTER JOIN quatro q ON q.codi_emp = j.codi_emp
     WHERE COALESCE(j.n, 0) > 0 OR COALESCE(q.n, 0) > 0
),
hist AS (
    SELECT a.CODI_EMP AS codi_emp, a.I_EMPREGADOS AS i_empregados, a.DATA_REAL AS ini, a.DATA_FIM AS fim,
           a.I_AFASTAMENTOS AS tipo
      FROM bethadba.FOAFASTAMENTOS a, mm
     WHERE a.I_AFASTAMENTOS IN (3, 6, 10, 12, 17, 18, 37, 38, 42, 43, 44, 45, 49, 50, 51, 54, 55, 56,
                                61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 72, 73,
                                81, 82, 83, 84, 85, 86, 87, 88)
       AND a.DATA_REAL <= mm.hoje
       AND a.CODI_EMP IN (SELECT x.codi_emp FROM empresas x)
)
SELECT (SELECT COUNT(*) FROM cmp) AS empresas_com_afastado,
       (SELECT COUNT(*) FROM cmp WHERE n_jornadas = n_quatro) AS empresas_batem,
       (SELECT COUNT(*) FROM cmp WHERE n_jornadas <> n_quatro) AS empresas_diferem,
       (SELECT COALESCE(SUM(menos_10), 0) FROM quatro) AS doenca_menos_10,
       (SELECT COALESCE(SUM(em_cadeia), 0) FROM quatro) AS abertos_em_cadeia,
       (SELECT COUNT(*) FROM hist) AS doenca_linhas,
       (SELECT COUNT(*) FROM hist b WHERE EXISTS (SELECT 1 FROM hist a WHERE a.codi_emp = b.codi_emp
           AND a.i_empregados = b.i_empregados AND a.ini < b.ini
           AND a.fim BETWEEN DATEADD(day, -1, b.ini) AND b.ini
           AND NOT EXISTS (SELECT 1 FROM hist c WHERE c.codi_emp = b.codi_emp AND c.i_empregados = b.i_empregados
                                AND c.ini > a.ini AND c.ini < b.ini))) AS doenca_emendada,
       (SELECT COUNT(*) FROM hist b WHERE EXISTS (SELECT 1 FROM hist a WHERE a.codi_emp = b.codi_emp
           AND a.i_empregados = b.i_empregados AND a.ini < b.ini
           AND a.fim BETWEEN DATEADD(day, -60, b.ini) AND DATEADD(day, -2, b.ini)
           AND NOT EXISTS (SELECT 1 FROM hist c WHERE c.codi_emp = b.codi_emp AND c.i_empregados = b.i_empregados
                                AND c.ini > a.ini AND c.ini < b.ini))) AS doenca_volta_60,
       (SELECT COUNT(*) FROM hist b WHERE b.tipo IN (10, 12, 38, 51, 56, 63, 64, 69, 72)
           AND NOT EXISTS (SELECT 1 FROM hist a WHERE a.codi_emp = b.codi_emp AND a.i_empregados = b.i_empregados
           AND a.ini < b.ini AND a.fim BETWEEN DATEADD(day, -60, b.ini) AND b.ini)) AS novo_sem_anterior
  FROM p
