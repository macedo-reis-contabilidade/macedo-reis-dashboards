-- piscofins_ncm_compras.sql (rascunho da fila de 23/12/2026): as NF-e de compra de UM código do Domínio num mês, uma
-- linha por item, pra saber o CST do PIS que a compra de cada produto teve (o grupo "fornecedor": o produto monofásico,
-- por ST ou de alíquota zero, que o fornecedor já vende sem o PIS e a Cofins) e o crédito do PIS e da Cofins da compra
-- (no não cumulativo). Os três parâmetros são o código da empresa, o primeiro e o último dia do mês (pela data de
-- entrada, dent_ent, a do livro).
-- Tabelas: bethadba.efentradas (o segmento: o CFOP, codi_nat; a chave), bethadba.efespecies (o modelo 55),
-- bethadba.efmvepro (o item: o produto, codi_pdi; o número do item na nota, SEQUENCIAL_ITEM_MEP, que é o nItem do XML;
-- o CFOP, cfop_mep; o CST do PIS de quem compra, cst_pis_mep — 50 a 56 com crédito, 70 sem direito a crédito, 73 alíquota
-- zero, 75 substituição tributária, 98 outras —; a base e o valor do PIS e da Cofins) e bethadba.efprodutos (o NCM).
-- Entra a nota emitida por terceiro (emitente_ent T), fora a cancelada, denegada ou inutilizada (situacao 2 a 5). A chave
-- e o número do item só servem pra achar o item no XML (o CST que o fornecedor pôs): nada disto sai do PC. Os nomes das
-- colunas não levam a palavra "pis" (a trava do dado pessoal da ponte).
WITH p AS (SELECT CAST(? AS INTEGER) AS emp, CAST(? AS DATE) AS ini, CAST(? AS DATE) AS fim)
SELECT NULLIF(TRIM(e.chave_nfe_ent), '') AS chave,
       STRING(e.codi_emp, '|', e.codi_esp, '|', e.seri_ent, '|', e.nume_ent, '|', e.codi_for) AS nota,
       e.codi_nat AS cfop_segmento,
       m.SEQUENCIAL_ITEM_MEP AS item,
       NULLIF(TRIM(m.codi_pdi), '') AS produto,
       NULLIF(TRIM(pr.cncm_pdi), '') AS ncm,
       m.cfop_mep AS cfop,
       m.cst_pis_mep AS cst_p,
       COALESCE(m.VALOR_CONTABIL_MEP, 0) AS valor,
       COALESCE(m.bc_pis_mep, 0) AS base_p,
       COALESCE(m.valor_pis_mep, 0) AS valor_p,
       COALESCE(m.valor_cofins_mep, 0) AS valor_c
  FROM bethadba.efentradas e
  JOIN p ON e.codi_emp = p.emp
  JOIN bethadba.efespecies s ON s.codi_esp = e.codi_esp
  JOIN bethadba.efmvepro m ON m.codi_emp = e.codi_emp AND m.codi_ent = e.codi_ent
  LEFT JOIN bethadba.efprodutos pr ON pr.codi_emp = m.codi_emp AND pr.codi_pdi = m.codi_pdi
 WHERE e.dent_ent BETWEEN p.ini AND p.fim
   AND COALESCE(e.situacao_ent, 0) NOT IN (2, 3, 4, 5)
   AND TRIM(s.codigo_modelo) = '55'
   AND COALESCE(e.emitente_ent, 'T') = 'T'
