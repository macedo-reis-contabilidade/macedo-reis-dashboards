-- vendas_icms_compras.sql (rascunho da fila de 22/12/2026, item 1): as NF-e de compra de UM código do Domínio num mês,
-- uma linha por item, com o ICMS do item. Os três parâmetros são o código da empresa, o primeiro e o último dia do mês
-- (pela data de entrada, dent_ent, a do livro).
-- Tabelas: bethadba.efentradas (uma linha por segmento da nota; codi_nat é o CFOP do segmento), bethadba.efespecies (o
-- modelo), bethadba.effornece (o estado e o regime de apuração do fornecedor, regime_for: N normal, M ME, E EPP, S e P
-- do Simples, O outros, U imune, I isenta), bethadba.efmvepro (os itens, ligados ao segmento por codi_emp + codi_ent:
-- o CFOP do item, cfop_mep; a situação tributária do ICMS ou o CSOSN, cst_mep, a irmã da efmvspro.cst_msp; a base, a
-- alíquota e o valor do ICMS, bicms_mep, aliicms_mep e valor_icms_mep; o ICMS-ST, valor_subtri_mep; o ICMS diferido,
-- VALOR_ICMS_PROPRIO_DIFERIDO) e bethadba.efprodutos (o NCM do cadastro, cncm_pdi).
-- Entra: modelo 55, emitida por terceiro (emitente_ent T). Fica de fora a cancelada, denegada ou inutilizada (situacao 2 a
-- 5). O corte dos CFOPs de compra (os do ponte/consultas/compras.sql) é feito no script, pelo CFOP do item (sem ele, o do
-- segmento), pra contar quantos itens têm o CFOP diferente do segmento. A chave e o número do item só servem pra conferir
-- o item com o XML no script: nada disto sai do PC. Nenhuma coluna de nome, documento ou contato.
WITH p AS (SELECT CAST(? AS INTEGER) AS emp, CAST(? AS DATE) AS ini, CAST(? AS DATE) AS fim)
SELECT TRIM(e.chave_nfe_ent) AS chave,
       e.codi_ent AS segmento,
       e.codi_nat AS cfop_segmento,
       f.sigl_est AS uf,
       TRIM(f.regime_for) AS regime,
       m.SEQUENCIAL_ITEM_MEP AS item,
       m.nume_mep AS item_seq,
       NULLIF(TRIM(pr.cncm_pdi), '') AS ncm,
       m.cfop_mep AS cfop,
       m.cst_mep AS cst,
       m.vpro_mep AS valor_item,
       m.vdes_mep AS desconto,
       m.bicms_mep AS base_icms,
       m.aliicms_mep AS aliquota_icms,
       m.valor_icms_mep AS valor_icms,
       m.valor_subtri_mep AS valor_st,
       m.VALOR_ICMS_PROPRIO_DIFERIDO AS icms_diferido
  FROM bethadba.efentradas e
  JOIN p ON e.codi_emp = p.emp
  JOIN bethadba.efespecies s ON s.codi_esp = e.codi_esp
  JOIN bethadba.effornece f ON f.codi_emp = e.codi_emp AND f.codi_for = e.codi_for
  JOIN bethadba.efmvepro m ON m.codi_emp = e.codi_emp AND m.codi_ent = e.codi_ent
  LEFT JOIN bethadba.efprodutos pr ON pr.codi_emp = m.codi_emp AND pr.codi_pdi = m.codi_pdi
 WHERE e.dent_ent BETWEEN p.ini AND p.fim
   AND COALESCE(e.situacao_ent, 0) NOT IN (2, 3, 4, 5)
   AND s.codigo_modelo = '55'
   AND e.emitente_ent = 'T'
 ORDER BY e.dent_ent, e.chave_nfe_ent, e.codi_ent, m.nume_mep
