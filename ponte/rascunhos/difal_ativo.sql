-- difal_ativo.sql (rascunho da fila de 23/12/2026, o DIFAL do imobilizado e do uso e consumo comprados de fora do RS):
-- os segmentos das notas de entrada de um mês (pela data de entrada) com o CFOP de fora do estado e final 406, 407, 551
-- ou 556, de todas as empresas, fora a nota cancelada, denegada ou inutilizada (situacao_ent 2 a 5, como no
-- ponte/consultas/entradas_icms.sql). Os dois parâmetros são o primeiro e o último dia do mês.
-- Tabelas: bethadba.efentradas (uma linha por segmento: codi_nat = o CFOP, de quatro dígitos em 2026; vcon_ent o valor
-- contábil), bethadba.efimpent (codi_imp 1 = ICMS: a base, o valor e a alíquota; codi_imp 8 = DIFALI, o diferencial de
-- alíquota que o Domínio calcula na entrada), bethadba.effornece (o fornecedor da nota, pra a página do PC),
-- bethadba.geempre (stat_emp A, M, C e B = ativa, como no ponte/consultas/empresas.sql) e
-- bethadba.EFPARAMETRO_VIGENCIA (o RFED_PAR na data de entrada: 2 e 4 = Simples, como no numeracao_regime.sql).
-- O fornecedor, o número e a chave ficam no PC: o script não os põe no repositório nem na conversa.
WITH p AS (SELECT CAST(? AS DATE) AS ini, CAST(? AS DATE) AS fim),
seg AS (
    SELECT e.codi_emp, e.codi_ent, e.codi_nat, e.nume_ent, e.seri_ent, e.codi_for, e.dent_ent, e.vcon_ent,
           e.chave_nfe_ent
      FROM bethadba.efentradas e, p
     WHERE e.dent_ent BETWEEN p.ini AND p.fim
       AND COALESCE(e.situacao_ent, 0) NOT IN (2, 3, 4, 5)
       AND e.codi_nat IN (2406, 2407, 2551, 2556)
),
imp AS (
    SELECT i.codi_emp, i.codi_ent,
           SUM(CASE WHEN i.codi_imp = 1 THEN i.bcal_ien ELSE 0 END) AS base,
           SUM(CASE WHEN i.codi_imp = 1 THEN i.vlor_ien ELSE 0 END) AS icms,
           MAX(CASE WHEN i.codi_imp = 1 THEN i.aliq_ien END) AS aliq,
           SUM(CASE WHEN i.codi_imp = 8 THEN i.vlor_ien ELSE 0 END) AS difali
      FROM seg JOIN bethadba.efimpent i ON i.codi_emp = seg.codi_emp AND i.codi_ent = seg.codi_ent
     WHERE i.codi_imp IN (1, 8)
     GROUP BY i.codi_emp, i.codi_ent
)
SELECT seg.codi_emp AS codigo,
       CASE WHEN UPPER(TRIM(g.stat_emp)) IN ('A', 'M', 'C', 'B') THEN 1 ELSE 0 END AS ativa,
       COALESCE(NULLIF(TRIM(g.razao_emp), ''), TRIM(g.nome_emp)) AS razao,
       (SELECT FIRST v.RFED_PAR FROM bethadba.EFPARAMETRO_VIGENCIA v
         WHERE v.CODI_EMP = seg.codi_emp AND v.VIGENCIA_PAR <= seg.dent_ent
         ORDER BY v.VIGENCIA_PAR DESC) AS regime,
       seg.codi_ent AS lancamento,
       seg.codi_nat AS cfop,
       CAST(seg.nume_ent AS VARCHAR(20)) AS numero,
       TRIM(seg.seri_ent) AS serie,
       seg.codi_for AS cod_fornecedor,
       TRIM(f.nome_for) AS fornecedor,
       f.sigl_est AS uf_fornecedor,
       seg.dent_ent AS entrada,
       seg.vcon_ent AS valor,
       TRIM(seg.chave_nfe_ent) AS chave,
       COALESCE(imp.base, 0) AS base_icms,
       COALESCE(imp.icms, 0) AS icms,
       imp.aliq AS aliq_icms,
       COALESCE(imp.difali, 0) AS difali
  FROM seg
  JOIN bethadba.geempre g ON g.codi_emp = seg.codi_emp
  LEFT JOIN imp ON imp.codi_emp = seg.codi_emp AND imp.codi_ent = seg.codi_ent
  LEFT JOIN bethadba.effornece f ON f.codi_emp = seg.codi_emp AND f.codi_for = seg.codi_for
 ORDER BY seg.codi_emp, seg.dent_ent, seg.codi_ent
