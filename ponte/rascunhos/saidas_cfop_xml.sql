-- saidas_cfop_xml.sql (rascunho da fila de 08/12/2026, item 3.1): o XML guardado das notas de saída de UM código do
-- Domínio emitidas num mês, o que o catálogo da Domínio Atendimento ainda tem. Os três parâmetros são o código da
-- empresa, o primeiro e o último dia do mês.
-- O catálogo (bethadba.EFATENDIMENTO_NFE_CATALOGO) é filtrado pela empresa, pelo TIPO 2 (saída), pelo XML_EXCLUIDO 0 e
-- pela emissão antes de ligar à bethadba.EFATENDIMENTO_NFE_XML_V2 (CONTEUDO_XML, pelo I_CATALOGO). A nota da escrita
-- fiscal do mês emitida em outro mês vem pelo saidas_cfop_xml_chave.sql (as duas juntas num OR passaram de 8 minutos num
-- mês). O XML é o texto do nfeProc (a fila do XML, 03/11/2026): vai pro PC como está, nunca pro repositório nem pra
-- conversa. Ele vem compactado (o COMPRESS do SQL Anywhere, gzip): trazer o XML cru levou 535 s pras 1.888 notas de um
-- mês de uma empresa, e o compactado é 10 vezes mais rápido (50 notas: 15,1 s cru, 1,6 s compactado); o script o
-- descompacta no PC, e o arquivo sai idêntico ao que está na XML_V2 (conferido em 20 notas, byte a byte).
WITH p AS (SELECT CAST(? AS INTEGER) AS emp, CAST(? AS DATE) AS ini, CAST(? AS DATE) AS fim),
c AS (
    SELECT TRIM(c.CHAVE) AS chave, c.I_CATALOGO
      FROM bethadba.EFATENDIMENTO_NFE_CATALOGO c
      JOIN p ON c.CODI_EMP = p.emp
     WHERE c.TIPO = 2
       AND c.XML_EXCLUIDO = 0
       AND c.EMISSAO BETWEEN p.ini AND p.fim
)
SELECT c.chave AS chave,
       COMPRESS(x.CONTEUDO_XML, 'gzip') AS conteudo
  FROM c
  JOIN bethadba.EFATENDIMENTO_NFE_XML_V2 x ON x.I_CATALOGO = c.I_CATALOGO
 ORDER BY c.chave
