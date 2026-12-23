-- vendas_icms_vendas.sql (rascunho da fila de 22/12/2026, itens 2 e 4.5): as notas de saída de UM código do Domínio num
-- mês, uma linha por item, como o saidas_cfop_itens.sql (o mesmo corte: o acumulador de faturamento da vigência mais
-- recente até o fim do mês; fora a nota cancelada, denegada ou inutilizada), com a quem a nota foi.
-- Os três parâmetros são o código da empresa, o primeiro e o último dia do mês (pela data de saída, dsai_sai).
-- A quem vende sai já classificado aqui, pelo cliente da nota (bethadba.efclientes: tins_cli 1 CNPJ, 2 CPF; insc_cli a
-- inscrição estadual; PRODUTOR_RURAL_PF_CLI): destino = cnpj, pf_produtor (CPF com a inscrição estadual ou marcado
-- produtor rural), pf (CPF sem inscrição), sem (o cliente sem documento, o consumidor da NFC-e) ou outro. Nenhum
-- documento, nome ou inscrição sai da consulta: só a classe.
WITH p AS (SELECT CAST(? AS INTEGER) AS emp, CAST(? AS DATE) AS ini, CAST(? AS DATE) AS fim),
v AS (
    SELECT a.CODI_EMP, a.CODI_ACU, a.IFAT_ACU
      FROM bethadba.EFACUMULADOR_VIGENCIA a, p
     WHERE a.CODI_EMP = p.emp
       AND a.VIGENCIA_ACU = (SELECT MAX(b.VIGENCIA_ACU) FROM bethadba.EFACUMULADOR_VIGENCIA b
                              WHERE b.CODI_EMP = a.CODI_EMP AND b.CODI_ACU = a.CODI_ACU AND b.VIGENCIA_ACU <= p.fim)
)
SELECT s.dsai_sai AS dia,
       TRIM(e.codigo_modelo) AS modelo,
       STRING(s.codi_emp, '|', s.codi_esp, '|', s.seri_sai, '|', s.sub_serie_sai, '|', s.nume_sai, '|', s.codi_cli)
           AS nota,
       s.codi_sai AS segmento,
       s.codi_nat AS cfop_segmento,
       COALESCE(v.IFAT_ACU, 'N') AS faturamento,
       m.nume_msp AS item,
       NULLIF(TRIM(pr.cncm_pdi), '') AS ncm,
       TRIM(pr.desc_pdi) AS descricao,
       m.cfop_msp AS cfop,
       m.cst_msp AS cst,
       m.vpro_msp AS valor_item,
       m.vdes_msp AS desconto,
       CASE WHEN c.tins_cli = 1 AND NULLIF(TRIM(c.cgce_cli), '') IS NOT NULL THEN 'cnpj'
            WHEN c.tins_cli = 2 AND NULLIF(TRIM(c.cgce_cli), '') IS NOT NULL
                 AND (NULLIF(TRIM(c.insc_cli), '') IS NOT NULL AND UPPER(TRIM(c.insc_cli)) NOT IN ('ISENTO', 'ISENTA')
                      OR COALESCE(c.PRODUTOR_RURAL_PF_CLI, 'N') = 'S') THEN 'pf_produtor'
            WHEN c.tins_cli = 2 AND NULLIF(TRIM(c.cgce_cli), '') IS NOT NULL THEN 'pf'
            WHEN NULLIF(TRIM(c.cgce_cli), '') IS NULL THEN 'sem'
            ELSE 'outro' END AS destino
  FROM bethadba.efsaidas s
  JOIN p ON s.codi_emp = p.emp
  LEFT JOIN bethadba.efespecies e ON e.codi_esp = s.codi_esp
  LEFT JOIN v ON v.CODI_EMP = s.codi_emp AND v.CODI_ACU = s.codi_acu
  LEFT JOIN bethadba.efclientes c ON c.codi_emp = s.codi_emp AND c.codi_cli = s.codi_cli
  JOIN bethadba.efmvspro m ON m.codi_emp = s.codi_emp AND m.codi_sai = s.codi_sai
  LEFT JOIN bethadba.efprodutos pr ON pr.codi_emp = m.codi_emp AND pr.codi_pdi = m.codi_pdi
 WHERE s.dsai_sai BETWEEN p.ini AND p.fim
   AND COALESCE(s.situacao_sai, 0) NOT IN (2, 3, 4, 5)
   AND COALESCE(s.cancelada_sai, 'N') <> 'S'
 ORDER BY s.dsai_sai, s.nume_sai, s.codi_sai, m.nume_msp
