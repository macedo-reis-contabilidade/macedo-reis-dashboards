-- piscofins_ncm_regime.sql (rascunho da fila de 23/12/2026): o regime federal de cada código do Domínio na vigência mais
-- recente até o dia (bethadba.EFPARAMETRO_VIGENCIA, RFED_PAR: 1 = Lucro Real, 2 e 4 = Simples, 5 = Presumido, pelas
-- apurações, a fila de 11/11/2026). O parâmetro é o último dia do mês.
WITH p AS (SELECT CAST(? AS DATE) AS dia)
SELECT v.CODI_EMP AS codigo,
       v.RFED_PAR AS regime
  FROM bethadba.EFPARAMETRO_VIGENCIA v, p
 WHERE v.VIGENCIA_PAR = (SELECT MAX(w.VIGENCIA_PAR) FROM bethadba.EFPARAMETRO_VIGENCIA w
                          WHERE w.CODI_EMP = v.CODI_EMP AND w.VIGENCIA_PAR <= p.dia)
 ORDER BY v.CODI_EMP
