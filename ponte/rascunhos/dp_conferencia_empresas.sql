-- dp_conferencia_empresas.sql (rascunho da fila de 10/12/2026, DP: a lista por empresa das conferências, só pro arquivo
-- do PC, C:\ponte-dominio\prazos_dp_conferencia.txt, pra Vitória conferir no Domínio; nunca pro repositório). Uma linha
-- por empresa, só das empresas com algum número maior que zero. Um parâmetro: o dia da leitura (date). Só o código da
-- empresa e contagens: nada de empregado, de data ou de linha por pessoa.
-- Tabelas: bethadba.FOFERIAS_GOZO (GOZO_INICIO, TIPO), bethadba.fobasesserv (competencia, tipo_process, simulacao) e
-- bethadba.foempregados (contr_exper, QUANTIDADE_DIAS_CONTRATO_EXPERIENCIA,
-- QUANTIDADE_DIAS_PRORROGACAO_CONTRATO_EXPERIENCIA, fim_praz_det, pro_praz_det); os ativos e o corte das empresas, como
-- o jornadas.sql (bethadba.forescisoes, bethadba.geempre).
-- ferias_n_gozo e ferias_n_calculo: a conferência (c) do dp_ferias_conferencia.sql (os empregados com férias gozadas e
--   com o cálculo de férias nos 12 meses fechados antes do mês do dia), só nas empresas em que os dois diferem ou só um
--   existe.
-- exper_soma_mais_90 e exper_prorrogacao_data_diferente: as do dp_experiencia_conferencia.sql, por empresa.
-- Fora: as empresas em que as duas conferências batem.
WITH p AS (SELECT CAST(? AS DATE) AS hoje),
mm AS (SELECT p.hoje, YMD(YEAR(p.hoje), MONTH(p.hoje), 1) AS ini,
              DATEADD(month, -12, YMD(YEAR(p.hoje), MONTH(p.hoje), 1)) AS ini12,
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
ferias AS (
    SELECT COALESCE(g.codi_emp, f.codi_emp) AS codi_emp, g.n AS ferias_n_gozo, f.n AS ferias_n_calculo
      FROM gozo g FULL OUTER JOIN fer f ON f.codi_emp = g.codi_emp
     WHERE g.n IS NULL OR f.n IS NULL OR g.n <> f.n
),
exper AS (
    SELECT e.codi_emp,
           SUM(CASE WHEN COALESCE(e.QUANTIDADE_DIAS_CONTRATO_EXPERIENCIA, 0)
                         + COALESCE(e.QUANTIDADE_DIAS_PRORROGACAO_CONTRATO_EXPERIENCIA, 0) > 90 THEN 1 ELSE 0 END)
               AS exper_soma_mais_90,
           SUM(CASE WHEN e.pro_praz_det IS NOT NULL
                     AND e.pro_praz_det <> DATEADD(day, COALESCE(e.QUANTIDADE_DIAS_PRORROGACAO_CONTRATO_EXPERIENCIA, 0),
                                                  e.fim_praz_det) THEN 1 ELSE 0 END) AS exper_prorrogacao_data_diferente
      FROM bethadba.foempregados e, mm
     WHERE e.contr_exper = 1 AND e.fim_praz_det IS NOT NULL
       AND COALESCE(e.CATEGORIA_ESOCIAL_EMPREGADO, e.CATEGORIA_ESOCIAL) BETWEEN 101 AND 111
       AND (CASE WHEN e.emprego_ant IN (2, 3, 4) AND e.data_transf > e.admissao
                 THEN e.data_transf ELSE e.admissao END) <= mm.hoje
       AND NOT EXISTS (SELECT 1 FROM bethadba.forescisoes r
                        WHERE r.codi_emp = e.codi_emp AND r.i_empregados = e.i_empregados
                          AND r.tipo = 1 AND r.demissao <= mm.hoje)
       AND e.codi_emp IN (SELECT x.codi_emp FROM empresas x)
     GROUP BY e.codi_emp
)
SELECT COALESCE(f.codi_emp, x.codi_emp) AS codigo, f.ferias_n_gozo, f.ferias_n_calculo,
       COALESCE(x.exper_soma_mais_90, 0) AS exper_soma_mais_90,
       COALESCE(x.exper_prorrogacao_data_diferente, 0) AS exper_prorrogacao_data_diferente
  FROM ferias f FULL OUTER JOIN exper x ON x.codi_emp = f.codi_emp
 WHERE f.codi_emp IS NOT NULL OR x.exper_soma_mais_90 > 0 OR x.exper_prorrogacao_data_diferente > 0
 ORDER BY 1
