-- dp_esocial_conferencia.sql (rascunho da fila de 10/12/2026, DP: a conferência do eSocial dentro do Domínio). Uma
-- linha só, do escritório inteiro: nada por empresa. Um parâmetro: o dia da leitura (date).
-- A folha do mês anterior calculada (bethadba.fobasesserv, o cálculo 11, fora a simulação, com a competência no mês
-- anterior ao do dia) contra o fechamento dela aceito no eSocial (bethadba.FOESOCIAL_DADOS_EVENTOS, o evento 1299
-- validado, com a competência do cálculo no mesmo mês), empresa por empresa, no corte das empresas do jornadas.sql
-- (a ativa no Domínio ou com a folha do mês do dia calculada; aqui também a com a folha do mês anterior).
-- os_dois, so_folha e so_fechamento: as empresas com os dois, só a folha e só o S-1299.
-- so_folha_fechada_pela_raiz: das só com a folha, as que têm o S-1299 aceito noutra empresa da mesma raiz do CNPJ (a
--   matriz fecha pelas filiais: o eSocial é por raiz). A raiz: bethadba.geempre ("Empresa - Cadastro": cgce_emp, "CNPJ";
--   tins_emp, "Tipo da inscrição(1 - CNPJ/2 - CPF/3 - CEI/6 - CAEPF)", só o 1), os 8 primeiros do CNPJ de 14, só no
--   join: o documento nunca sai.
-- reaberta: das com o S-1299 aceito, as com uma reabertura (o evento 1298) validada com a volta depois da do último
--   1299 aceito (DATA_HORA_CONCLUSAO: o reenvio reaproveita a linha), na mesma competência; sem o corte das empresas.
WITH p AS (SELECT CAST(? AS DATE) AS hoje),
mm AS (SELECT p.hoje, YMD(YEAR(p.hoje), MONTH(p.hoje), 1) AS ini,
              DATEADD(month, -1, YMD(YEAR(p.hoje), MONTH(p.hoje), 1)) AS ini_ant,
              DATEADD(day, -1, YMD(YEAR(p.hoje), MONTH(p.hoje), 1)) AS fim_ant,
              DATEADD(day, -1, DATEADD(month, 1, YMD(YEAR(p.hoje), MONTH(p.hoje), 1))) AS fim FROM p),
calc AS (
    SELECT b.codi_emp
      FROM bethadba.fobasesserv b, mm
     WHERE b.competencia BETWEEN mm.ini AND mm.fim AND b.tipo_process = 11 AND b.simulacao = 0
     GROUP BY b.codi_emp
),
folha AS (
    SELECT b.codi_emp
      FROM bethadba.fobasesserv b, mm
     WHERE b.competencia BETWEEN mm.ini_ant AND mm.fim_ant AND b.tipo_process = 11 AND b.simulacao = 0
     GROUP BY b.codi_emp
),
empresas AS (
    SELECT g.codi_emp FROM bethadba.geempre g WHERE UPPER(TRIM(g.stat_emp)) IN ('A', 'M', 'C', 'B')
    UNION
    SELECT c.codi_emp FROM calc c
    UNION
    SELECT f.codi_emp FROM folha f
),
fech AS (
    SELECT d.CODI_EMP AS codi_emp, MAX(d.DATA_HORA_CONCLUSAO) AS ultimo
      FROM bethadba.FOESOCIAL_DADOS_EVENTOS d, mm
     WHERE d.I_EVENTO_ESOCIAL = 1299 AND d.VALIDADO = 1
       AND d.COMPETENCIA_CALCULO BETWEEN mm.ini_ant AND mm.fim_ant
     GROUP BY d.CODI_EMP
),
reab AS (
    SELECT f.codi_emp
      FROM fech f, mm
     WHERE EXISTS (SELECT 1 FROM bethadba.FOESOCIAL_DADOS_EVENTOS r
                    WHERE r.CODI_EMP = f.codi_emp AND r.I_EVENTO_ESOCIAL = 1298 AND r.VALIDADO = 1
                      AND r.COMPETENCIA_CALCULO BETWEEN mm.ini_ant AND mm.fim_ant AND r.DATA_HORA_CONCLUSAO > f.ultimo)
),
raiz AS (
    SELECT g.codi_emp, LEFT(TRIM(g.cgce_emp), 8) AS raiz
      FROM bethadba.geempre g
     WHERE g.tins_emp = 1 AND LENGTH(TRIM(g.cgce_emp)) = 14
),
cmp AS (
    SELECT e.codi_emp,
           CASE WHEN e.codi_emp IN (SELECT codi_emp FROM folha) THEN 1 ELSE 0 END AS tem_folha,
           CASE WHEN e.codi_emp IN (SELECT codi_emp FROM fech) THEN 1 ELSE 0 END AS tem_fech,
           CASE WHEN EXISTS (SELECT 1 FROM raiz r1, raiz r2, fech f
                              WHERE r1.codi_emp = e.codi_emp AND r2.raiz = r1.raiz AND r2.codi_emp <> e.codi_emp
                                AND f.codi_emp = r2.codi_emp) THEN 1 ELSE 0 END AS fech_raiz
      FROM empresas e
)
SELECT SUM(CASE WHEN tem_folha = 1 AND tem_fech = 1 THEN 1 ELSE 0 END) AS os_dois,
       SUM(CASE WHEN tem_folha = 1 AND tem_fech = 0 THEN 1 ELSE 0 END) AS so_folha,
       SUM(CASE WHEN tem_folha = 0 AND tem_fech = 1 THEN 1 ELSE 0 END) AS so_fechamento,
       SUM(CASE WHEN tem_folha = 1 AND tem_fech = 0 AND fech_raiz = 1 THEN 1 ELSE 0 END) AS so_folha_fechada_pela_raiz,
       (SELECT COUNT(*) FROM reab) AS reaberta
  FROM cmp
