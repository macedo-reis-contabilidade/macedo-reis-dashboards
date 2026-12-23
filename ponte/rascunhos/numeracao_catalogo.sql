-- numeracao_catalogo.sql (rascunho da fila de 23/12/2026): as notas que o catálogo da Domínio Atendimento
-- (bethadba.EFATENDIMENTO_NFE_CATALOGO) tem de UM código do Domínio, emitidas num mês: a entrada (TIPO 1: o PC fica só
-- com a que a própria empresa emitiu, pelo CNPJ da chave), a saída (TIPO 2) e o cancelamento (TIPO 3). Os três
-- parâmetros são o código da empresa, o primeiro e o último dia do mês. Com o XML = XML_EXCLUIDO 0 e a linha na
-- bethadba.EFATENDIMENTO_NFE_XML_V2 (só pela chave da linha, I_CATALOGO, sem ler o XML), como nas saidas_cfop_cat_*.sql.
-- A chave só serve pra achar no PC o emitente, o modelo, a série e o número de cada nota: não sai dele.
WITH p AS (SELECT CAST(? AS INTEGER) AS emp, CAST(? AS DATE) AS ini, CAST(? AS DATE) AS fim),
c AS (
    SELECT TRIM(c.CHAVE) AS chave, c.I_CATALOGO, c.TIPO, c.TIPO_NOTA, c.XML_EXCLUIDO, c.NOTA_CANCELADA, c.IMPORTADA,
           c.EMISSAO
      FROM bethadba.EFATENDIMENTO_NFE_CATALOGO c
      JOIN p ON c.CODI_EMP = p.emp
     WHERE c.TIPO IN (1, 2, 3)
       AND c.EMISSAO BETWEEN p.ini AND p.fim
)
SELECT c.chave AS chave,
       c.TIPO AS tipo,
       c.TIPO_NOTA AS tipo_nota,
       c.XML_EXCLUIDO AS excluido,
       c.NOTA_CANCELADA AS nota_cancelada,
       c.IMPORTADA AS importada,
       c.EMISSAO AS emissao,
       CASE WHEN x.I_CATALOGO IS NULL THEN 0 ELSE 1 END AS na_xml_v2
  FROM c
  LEFT JOIN bethadba.EFATENDIMENTO_NFE_XML_V2 x ON x.I_CATALOGO = c.I_CATALOGO
