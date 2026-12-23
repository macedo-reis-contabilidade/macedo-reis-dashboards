-- piscofins_ncm_vendas.sql (rascunho da fila de 23/12/2026, o PIS e a Cofins das vendas pelo produto): as vendas de UM
-- código do Domínio num mês, uma linha por item, só dos segmentos de faturamento (o corte do faturamento.sql: IFAT_ACU
-- 'S' na vigência mais recente do acumulador até o fim do mês; fora a cancelada, denegada e inutilizada), como o
-- vendas_icms_vendas.sql, com a quem a nota foi. Os três parâmetros são o código da empresa, o primeiro e o último dia do
-- mês (pela data de saída, dsai_sai, a da apuração).
-- Do item (bethadba.efmvspro): o produto (codi_pdi) e, do cadastro (bethadba.efprodutos), o NCM e a descrição; o CFOP
-- (cfop_msp; sem ele, o do segmento); o valor contábil (VALOR_CONTABIL_MSP); o ICMS destacado (valor_icms_msp), o ICMS-ST
-- (valor_subtri_msp) e o IPI (vipi_msp); o CST do PIS e o da Cofins (cst_pis_msp, cst_cofins_msp) e a base e o valor de
-- cada um (bc_pis_msp, valor_pis_msp, bc_cofins_msp, valor_cofins_msp). Os nomes das colunas não levam a palavra "pis"
-- (a trava do dado pessoal da ponte): cst_p e cst_c, base_p e base_c, valor_p e valor_c.
-- A quem vende sai já classificado (bethadba.efclientes): cnpj, pf_produtor (CPF com inscrição estadual ou produtor
-- rural), pf, sem (o consumidor da NFC-e) ou outro. Nenhum documento, nome ou inscrição sai da consulta: só a classe.
WITH p AS (SELECT CAST(? AS INTEGER) AS emp, CAST(? AS DATE) AS ini, CAST(? AS DATE) AS fim),
v AS (
    SELECT a.CODI_EMP, a.CODI_ACU, a.IFAT_ACU
      FROM bethadba.EFACUMULADOR_VIGENCIA a, p
     WHERE a.CODI_EMP = p.emp
       AND a.VIGENCIA_ACU = (SELECT MAX(b.VIGENCIA_ACU) FROM bethadba.EFACUMULADOR_VIGENCIA b
                              WHERE b.CODI_EMP = a.CODI_EMP AND b.CODI_ACU = a.CODI_ACU AND b.VIGENCIA_ACU <= p.fim)
)
SELECT s.codi_sai AS segmento,
       s.codi_nat AS cfop_segmento,
       COALESCE(s.vcon_sai, 0) AS valor_segmento,
       m.nume_msp AS item,
       NULLIF(TRIM(m.codi_pdi), '') AS produto,
       NULLIF(TRIM(pr.cncm_pdi), '') AS ncm,
       TRIM(pr.desc_pdi) AS descricao,
       m.cfop_msp AS cfop,
       COALESCE(m.VALOR_CONTABIL_MSP, 0) AS valor,
       COALESCE(m.valor_icms_msp, 0) AS icms,
       COALESCE(m.valor_subtri_msp, 0) AS icms_st,
       COALESCE(m.vipi_msp, 0) AS ipi,
       m.cst_pis_msp AS cst_p,
       m.cst_cofins_msp AS cst_c,
       COALESCE(m.bc_pis_msp, 0) AS base_p,
       COALESCE(m.valor_pis_msp, 0) AS valor_p,
       COALESCE(m.bc_cofins_msp, 0) AS base_c,
       COALESCE(m.valor_cofins_msp, 0) AS valor_c,
       CASE WHEN c.tins_cli = 1 AND NULLIF(TRIM(c.cgce_cli), '') IS NOT NULL THEN 'cnpj'
            WHEN c.tins_cli = 2 AND NULLIF(TRIM(c.cgce_cli), '') IS NOT NULL
                 AND (NULLIF(TRIM(c.insc_cli), '') IS NOT NULL AND UPPER(TRIM(c.insc_cli)) NOT IN ('ISENTO', 'ISENTA')
                      OR COALESCE(c.PRODUTOR_RURAL_PF_CLI, 'N') = 'S') THEN 'pf_produtor'
            WHEN c.tins_cli = 2 AND NULLIF(TRIM(c.cgce_cli), '') IS NOT NULL THEN 'pf'
            WHEN NULLIF(TRIM(c.cgce_cli), '') IS NULL THEN 'sem'
            ELSE 'outro' END AS destino
  FROM bethadba.efsaidas s
  JOIN p ON s.codi_emp = p.emp
  JOIN v ON v.CODI_EMP = s.codi_emp AND v.CODI_ACU = s.codi_acu
  LEFT JOIN bethadba.efclientes c ON c.codi_emp = s.codi_emp AND c.codi_cli = s.codi_cli
  LEFT JOIN bethadba.efmvspro m ON m.codi_emp = s.codi_emp AND m.codi_sai = s.codi_sai
  LEFT JOIN bethadba.efprodutos pr ON pr.codi_emp = m.codi_emp AND pr.codi_pdi = m.codi_pdi
 WHERE s.dsai_sai BETWEEN p.ini AND p.fim
   AND COALESCE(s.situacao_sai, 0) NOT IN (2, 3, 4, 5)
   AND COALESCE(s.cancelada_sai, 'N') <> 'S'
   AND v.IFAT_ACU = 'S'
