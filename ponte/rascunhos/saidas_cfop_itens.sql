-- saidas_cfop_itens.sql (rascunho da fila de 08/12/2026, item 3): as notas de saída de UM código do Domínio num mês,
-- uma linha por item. Os três parâmetros são o código da empresa, o primeiro e o último dia do mês (pela data de saída,
-- dsai_sai, a da escrita fiscal).
-- Tabelas: bethadba.efsaidas ("Notas Fiscais de Saida", uma linha por segmento da nota — cada segmento com o seu codi_sai,
-- a sua natureza, codi_nat, que é o CFOP, o seu acumulador e o seu valor contábil), bethadba.efespecies (o modelo),
-- bethadba.EFACUMULADOR_VIGENCIA (o acumulador é de faturamento: a vigência mais recente até o fim do mês, IFAT_ACU, como
-- o faturamento.sql), bethadba.efmvspro ("Notas Fiscais de Saida - Produtos", os itens, ligados ao segmento por
-- codi_emp + codi_sai: o CFOP do item, cfop_msp; a situação tributária do ICMS ou o CSOSN, cst_msp; a base e o valor do
-- ICMS-ST, bicmsst_msp e valor_subtri_msp; o CEST do item, CODIGO_CEST) e bethadba.efprodutos (o cadastro de produtos da
-- empresa: a descrição, o NCM e o CEST — não os da nota). A nota leva o código da empresa (a empresa com mais de um
-- código não mistura as notas de um com as do outro). O item tem o próprio valor contábil (VALOR_CONTABIL_MSP).
-- Fica de fora a nota cancelada, denegada ou inutilizada (situacao 2 a 5). O segmento sem itens na Domínio vem numa linha
-- só, com as colunas do item em branco (o LEFT JOIN). O valor contábil do segmento repete em cada item dele.
WITH p AS (SELECT CAST(? AS INTEGER) AS emp, CAST(? AS DATE) AS ini, CAST(? AS DATE) AS fim),
v AS (
    SELECT a.CODI_EMP, a.CODI_ACU, a.IFAT_ACU
      FROM bethadba.EFACUMULADOR_VIGENCIA a, p
     WHERE a.CODI_EMP = p.emp
       AND a.VIGENCIA_ACU = (SELECT MAX(b.VIGENCIA_ACU) FROM bethadba.EFACUMULADOR_VIGENCIA b
                              WHERE b.CODI_EMP = a.CODI_EMP AND b.CODI_ACU = a.CODI_ACU AND b.VIGENCIA_ACU <= p.fim)
)
SELECT s.dsai_sai AS dia,
       s.ddoc_sai AS emissao,
       TRIM(e.codigo_modelo) AS modelo,
       TRIM(s.seri_sai) AS serie,
       s.nume_sai AS numero,
       NULLIF(TRIM(s.chave_nfe_sai), '') AS chave,
       STRING(s.codi_emp, '|', s.codi_esp, '|', s.seri_sai, '|', s.sub_serie_sai, '|', s.nume_sai, '|', s.codi_cli)
           AS nota,
       s.codi_sai AS segmento,
       s.codi_nat AS cfop_segmento,
       s.codi_acu AS acumulador,
       COALESCE(v.IFAT_ACU, 'N') AS faturamento,
       s.vcon_sai AS valor_contabil,
       m.nume_msp AS item,
       NULLIF(TRIM(m.codi_pdi), '') AS produto,
       TRIM(pr.desc_pdi) AS descricao,
       NULLIF(TRIM(pr.cncm_pdi), '') AS ncm,
       NULLIF(TRIM(pr.CODIGO_CEST), '') AS cest,
       NULLIF(TRIM(m.CODIGO_CEST), '') AS cest_item,
       m.cfop_msp AS cfop,
       m.cst_msp AS cst,
       NULLIF(TRIM(m.UNIDADE), '') AS unidade,
       m.qtde_msp AS quantidade,
       m.valor_unit_msp AS valor_unitario,
       m.vpro_msp AS valor_item,
       m.vdes_msp AS desconto,
       m.bicmsst_msp AS base_st,
       m.valor_subtri_msp AS valor_st,
       m.VALOR_CONTABIL_MSP AS valor_contabil_item
  FROM bethadba.efsaidas s
  JOIN p ON s.codi_emp = p.emp
  LEFT JOIN bethadba.efespecies e ON e.codi_esp = s.codi_esp
  LEFT JOIN v ON v.CODI_EMP = s.codi_emp AND v.CODI_ACU = s.codi_acu
  LEFT JOIN bethadba.efmvspro m ON m.codi_emp = s.codi_emp AND m.codi_sai = s.codi_sai
  LEFT JOIN bethadba.efprodutos pr ON pr.codi_emp = m.codi_emp AND pr.codi_pdi = m.codi_pdi
 WHERE s.dsai_sai BETWEEN p.ini AND p.fim
   AND COALESCE(s.situacao_sai, 0) NOT IN (2, 3, 4, 5)
   AND COALESCE(s.cancelada_sai, 'N') <> 'S'
 ORDER BY s.dsai_sai, s.nume_sai, s.codi_sai, m.nume_msp
