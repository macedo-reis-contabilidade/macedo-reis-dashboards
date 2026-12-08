-- saidas_cfop_cat_mes.sql (rascunho da fila de 08/12/2026, item 2.1): as notas de saída que o catálogo da Domínio
-- Atendimento tem de UM código do Domínio, emitidas num mês. Os três parâmetros são o código da empresa, o primeiro e o
-- último dia do mês.
-- O catálogo (bethadba.EFATENDIMENTO_NFE_CATALOGO) é filtrado pela empresa, pelo TIPO 2 (saída) e pela emissão antes de
-- ligar ao XML (bethadba.EFATENDIMENTO_NFE_XML_V2, só a chave da linha, I_CATALOGO, sem ler o XML): ligar o catálogo
-- inteiro passou de 8 minutos num mês. TIPO_NOTA 1 = NF-e, 3 = NFC-e. Com o XML = XML_EXCLUIDO 0 e a linha na XML_V2.
-- A chave só serve pra contar no PC (as notas da escrita fiscal com o XML): não sai dele.
WITH p AS (SELECT CAST(? AS INTEGER) AS emp, CAST(? AS DATE) AS ini, CAST(? AS DATE) AS fim),
c AS (
    SELECT TRIM(c.CHAVE) AS chave, c.I_CATALOGO, c.TIPO_NOTA, c.XML_EXCLUIDO
      FROM bethadba.EFATENDIMENTO_NFE_CATALOGO c
      JOIN p ON c.CODI_EMP = p.emp
     WHERE c.TIPO = 2
       AND c.EMISSAO BETWEEN p.ini AND p.fim
)
SELECT c.chave AS chave,
       c.TIPO_NOTA AS tipo_nota,
       c.XML_EXCLUIDO AS excluido,
       CASE WHEN x.I_CATALOGO IS NULL THEN 0 ELSE 1 END AS na_xml_v2
  FROM c
  LEFT JOIN bethadba.EFATENDIMENTO_NFE_XML_V2 x ON x.I_CATALOGO = c.I_CATALOGO
