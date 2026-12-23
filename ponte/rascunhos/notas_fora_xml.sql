-- notas_fora_xml.sql (rascunho da fila de 23/12/2026): o XML guardado no catálogo da Domínio Atendimento de algumas notas
-- de saída (TIPO 2, XML_EXCLUIDO 0) de UM código do Domínio, pela chave: as que estão no catálogo e não na escrita. O
-- primeiro parâmetro é o código da empresa; os outros, as chaves (o script troca o __CHAVES__ por um ? por chave, até
-- 100 de cada vez). Como no saidas_cfop_xml.sql, o XML vem compactado (o COMPRESS do SQL Anywhere, gzip: dez vezes mais
-- rápido que o cru) e o PC o descompacta. O ponte/consultas/notas_xml.sql, que a fila cita, é o das notas de COMPRA (pela
-- efentradas) e não acha a nota de venda que não foi lançada. O XML vai pro PC como está, nunca pro repositório nem pra
-- conversa.
WITH p AS (SELECT CAST(? AS INTEGER) AS emp),
c AS (
    SELECT TRIM(c.CHAVE) AS chave, c.I_CATALOGO
      FROM bethadba.EFATENDIMENTO_NFE_CATALOGO c
      JOIN p ON c.CODI_EMP = p.emp
     WHERE c.TIPO = 2
       AND c.XML_EXCLUIDO = 0
       AND TRIM(c.CHAVE) IN (__CHAVES__)
)
SELECT c.chave AS chave,
       COMPRESS(x.CONTEUDO_XML, 'gzip') AS conteudo
  FROM c
  JOIN bethadba.EFATENDIMENTO_NFE_XML_V2 x ON x.I_CATALOGO = c.I_CATALOGO
