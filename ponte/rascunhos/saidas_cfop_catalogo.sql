-- saidas_cfop_catalogo.sql (rascunho da fila de 08/12/2026, item 2.2): no escritório inteiro, só os totais do catálogo
-- da Domínio Atendimento (bethadba.EFATENDIMENTO_NFE_CATALOGO) por TIPO (1 entrada, 2 saída, 3 cancelamento, 4 serviço,
-- 5 outros) e TIPO_NOTA (1 NF-e, 2 CT-e, 3 NFC-e…), pela data de emissão, num mês, e quantos têm o XML (XML_EXCLUIDO 0
-- e a linha na bethadba.EFATENDIMENTO_NFE_XML_V2, só pela chave da linha, sem ler o XML). Os dois parâmetros são o
-- primeiro e o último dia do mês. Nenhuma empresa, chave ou valor: só as contagens.
WITH p AS (SELECT CAST(? AS DATE) AS ini, CAST(? AS DATE) AS fim),
c AS (
    SELECT c.I_CATALOGO, c.TIPO, c.TIPO_NOTA, c.XML_EXCLUIDO
      FROM bethadba.EFATENDIMENTO_NFE_CATALOGO c, p
     WHERE c.EMISSAO BETWEEN p.ini AND p.fim
)
SELECT c.TIPO AS tipo,
       c.TIPO_NOTA AS tipo_nota,
       COUNT(*) AS notas,
       SUM(CASE WHEN c.XML_EXCLUIDO = 0 AND x.I_CATALOGO IS NOT NULL THEN 1 ELSE 0 END) AS com_xml
  FROM c
  LEFT JOIN bethadba.EFATENDIMENTO_NFE_XML_V2 x ON x.I_CATALOGO = c.I_CATALOGO
 GROUP BY c.TIPO, c.TIPO_NOTA
 ORDER BY c.TIPO, c.TIPO_NOTA
