-- dp_esocial_tipos.sql (rascunho da fila de 10/12/2026, DP: as contagens do escritório inteiro dos eventos recusados
-- do eSocial). Uma linha por tipo de evento e código da resposta: nada por empresa, nada do evento. Um parâmetro: o
-- dia da leitura (date): os eventos gerados até o dia, de todo o tempo (sem a janela do mês do dp_esocial.sql), nas
-- empresas do corte, como o dp_esocial.sql (o jornadas.sql). As regras do recusado, como o dp_esocial.sql; e, à parte,
-- os não validados sem a volta do eSocial (sem_volta). O nome do evento: bethadba.FOESOCIAL_EVENTOS ("Eventos do
-- e-Social": DESCRICAO, "Descrição do evento do e-Social").
-- Tabelas: bethadba.FOESOCIAL_DADOS_EVENTOS (CODI_EMP, I_EVENTO_ESOCIAL, I_RESPOSTA, VALIDADO, DATA_HORA_CONCLUSAO,
-- DATA_CRIACAO_REGISTRO, DATA_ALTERACAO_REGISTRO; TABELA_DADOS e CHAVE_TABELA_DADOS só no join) e
-- bethadba.FOESOCIAL_EVENTOS; o corte, como o jornadas.sql (bethadba.fobasesserv, bethadba.geempre).
-- Fora: o validado; o não validado com um validado do mesmo tipo e do mesmo registro com a volta depois; o gerado
-- depois do dia; a empresa fora do corte.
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
)
SELECT x.evento, (SELECT TRIM(e.DESCRICAO) FROM bethadba.FOESOCIAL_EVENTOS e WHERE e.I_EVENTO_ESOCIAL = x.evento) AS descricao,
       x.resposta, SUM(x.recusado) AS recusados, SUM(x.sem_volta) AS sem_volta,
       COUNT(DISTINCT CASE WHEN x.recusado = 1 OR x.sem_volta = 1 THEN x.codi_emp END) AS empresas
  FROM (SELECT d.CODI_EMP AS codi_emp, d.I_EVENTO_ESOCIAL AS evento, d.I_RESPOSTA AS resposta,
               CASE WHEN d.VALIDADO = 0 AND d.DATA_HORA_CONCLUSAO IS NOT NULL
                     AND NOT EXISTS (SELECT 1 FROM bethadba.FOESOCIAL_DADOS_EVENTOS v
                                      WHERE v.CODI_EMP = d.CODI_EMP AND v.I_EVENTO_ESOCIAL = d.I_EVENTO_ESOCIAL
                                        AND v.TABELA_DADOS = d.TABELA_DADOS AND v.CHAVE_TABELA_DADOS = d.CHAVE_TABELA_DADOS
                                        AND v.VALIDADO = 1 AND v.DATA_HORA_CONCLUSAO > d.DATA_HORA_CONCLUSAO)
                    THEN 1 ELSE 0 END AS recusado,
               CASE WHEN d.DATA_HORA_CONCLUSAO IS NULL THEN 1 ELSE 0 END AS sem_volta
          FROM bethadba.FOESOCIAL_DADOS_EVENTOS d, p
         WHERE d.VALIDADO = 0
           AND COALESCE(d.DATA_CRIACAO_REGISTRO, d.DATA_ALTERACAO_REGISTRO, '1900-01-01') < DATEADD(day, 1, p.hoje)
           AND d.CODI_EMP IN (SELECT x.codi_emp FROM empresas x)) x
 GROUP BY x.evento, x.resposta
 ORDER BY 4 DESC, 5 DESC
