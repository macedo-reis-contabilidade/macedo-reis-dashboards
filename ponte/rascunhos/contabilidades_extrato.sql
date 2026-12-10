-- contabilidades_extrato.sql (rascunho da fila de 10/12/2026, as contabilidades do grupo 3, o extrato importado; a ponte
-- NÃO lê): as linhas do extrato bancário importado da empresa entre os dois parâmetros (o primeiro dia dos 12 meses antes
-- do primeiro mês aberto e o último dia do último mês aberto), uma por linha, pela conta do banco e pelo dia: a conta, a
-- importação e a competência dela, o dia, o lado (D soma: a entrada no banco; C subtrai: a saída), o valor, se a linha
-- tem lançamento contábil e se está conciliada. A descrição da linha (o histórico) e o documento NÃO são lidos: podem
-- ter o nome e o CPF de quem recebeu um Pix.
-- As tabelas do ponte/consultas/andamento.sql: bethadba.CTEXTRATO_BANCARIO_LANCAMENTO (a importação: CODI_CTA, a conta
-- contábil do banco; COMPETENCIA), _ITEM (cada linha: DATA_ITEM, VALOR, TIPO), _ITEM_LANCTO (o lançamento de cada linha)
-- e bethadba.CTCONCILIACAO_BANCARIA (a conciliação: CONCILIADO_DEB, CONCILIADO_CRE). O extrato da Contabilidade Digital
-- (as tabelas _ICEBERG) fica de fora. O código da empresa entra no lugar do marcador do corpo na hora de rodar, sem os
-- comentários. A saída fica só no PC.
WITH p AS (SELECT CAST(? AS DATE) AS ini, CAST(? AS DATE) AS fim)
SELECT e.CODI_CTA AS conta, e.I_LANCAMENTO AS importacao, e.COMPETENCIA AS competencia, i.I_ITEM AS item,
       i.DATA_ITEM AS dia, i.TIPO AS lado, CAST(i.VALOR AS NUMERIC(15,2)) AS valor,
       CASE WHEN EXISTS (SELECT 1 FROM bethadba.CTEXTRATO_BANCARIO_LANCAMENTO_ITEM_LANCTO x
                          WHERE x.CODI_EMP = i.CODI_EMP AND x.I_LANCAMENTO = i.I_LANCAMENTO AND x.I_ITEM = i.I_ITEM)
            THEN 1 ELSE 0 END AS lancado,
       CASE WHEN EXISTS (SELECT 1 FROM bethadba.CTCONCILIACAO_BANCARIA k
                          WHERE k.CODI_EMP = i.CODI_EMP AND k.I_LANCAMENTO = i.I_LANCAMENTO AND k.I_ITEM = i.I_ITEM
                            AND (k.CONCILIADO_DEB = 'S' OR k.CONCILIADO_CRE = 'S'))
            THEN 1 ELSE 0 END AS conciliado
  FROM bethadba.CTEXTRATO_BANCARIO_LANCAMENTO e
  JOIN bethadba.CTEXTRATO_BANCARIO_LANCAMENTO_ITEM i ON i.CODI_EMP = e.CODI_EMP AND i.I_LANCAMENTO = e.I_LANCAMENTO, p
 WHERE e.CODI_EMP = {EMPRESA} AND i.DATA_ITEM BETWEEN p.ini AND p.fim
 ORDER BY e.CODI_CTA, i.DATA_ITEM, i.I_LANCAMENTO, i.I_ITEM
