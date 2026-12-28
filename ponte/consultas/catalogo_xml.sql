-- catalogo_xml.sql: o XML guardado no catálogo da Domínio Atendimento das notas de saída de UM código do Domínio que
-- ficaram de fora da escrita, pela chave — a conferência do catálogo (ponte/catalogo.py, 28/12/2026). É a consulta que a
-- fila de 23/12/2026 rodou (ponte/rascunhos/notas_fora_xml.sql): o primeiro parâmetro é o código da empresa; os outros, as
-- chaves (a ponte troca o __CHAVES__ por um ? por chave, até 100 de cada vez), e o XML vem compactado (o COMPRESS do SQL
-- Anywhere, gzip: dez vezes mais rápido que o cru). Ele só é lido no PC, pra saber se a nota está autorizada e se é venda.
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
