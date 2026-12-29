-- vendas_ate_ontem_notas.sql (rascunho da fila de 28/12/2026, a venda do mês até ontem): as notas que o catálogo da Domínio
-- Atendimento (bethadba.EFATENDIMENTO_NFE_CATALOGO) tem de UM código do Domínio, emitidas entre dois dias: a saída (TIPO 2)
-- e o cancelamento (TIPO 3). Os três parâmetros são o código da empresa, o primeiro e o último dia.
-- O catálogo não guarda o valor da nota, nem a hora em que ela entrou: o DATA_HORA_REGISTRO_ONVIO vem sempre vazio (de 09 a
-- 12/2026, em todas as linhas), e a data que sobra é a do DATA_BAIXADO ("Data que o xml foi baixado", só o dia). O valor
-- e o resto saem do XML guardado (bethadba.EFATENDIMENTO_NFE_XML_V2, que é o nfeProc em texto, sem compactar), sem trazer
-- o XML: só um pedaço depois de cada marca, o LOCATE e o SUBSTRING do SQL Anywhere — o <vNF> (o total da nota), o <tpNF>,
-- o <finNFe>, o primeiro <CFOP> e o <cStat> do protocolo. O PC confere cada pedaço (sem a marca, o LOCATE dá 0 e o pedaço
-- é o começo do XML, que o PC descarta). A chave só serve pra achar no PC o emitente e o modelo: não sai dele.
WITH p AS (SELECT CAST(? AS INTEGER) AS emp, CAST(? AS DATE) AS ini, CAST(? AS DATE) AS fim),
c AS (
    SELECT TRIM(c.CHAVE) AS chave, c.I_CATALOGO, c.TIPO, c.NOTA_CANCELADA, c.EMISSAO, c.DATA_BAIXADO, c.TIPO_NOTA,
           c.XML_EXCLUIDO
      FROM bethadba.EFATENDIMENTO_NFE_CATALOGO c
      JOIN p ON c.CODI_EMP = p.emp
     WHERE c.TIPO IN (2, 3)
       AND c.EMISSAO BETWEEN p.ini AND p.fim
)
SELECT c.chave AS chave,
       c.TIPO AS tipo,
       c.NOTA_CANCELADA AS cancelada,
       c.EMISSAO AS emissao,
       c.DATA_BAIXADO AS baixado,
       c.TIPO_NOTA AS tipo_nota,
       c.XML_EXCLUIDO AS excluido,
       CASE WHEN x.I_CATALOGO IS NULL THEN 0 ELSE 1 END AS com_xml,
       CASE WHEN x.I_CATALOGO IS NULL THEN NULL
            ELSE CAST(SUBSTRING(x.CONTEUDO_XML, LOCATE(x.CONTEUDO_XML, '<vNF>') + 5, 20) AS VARCHAR(20)) END AS vnf,
       CASE WHEN x.I_CATALOGO IS NULL THEN NULL
            ELSE CAST(SUBSTRING(x.CONTEUDO_XML, LOCATE(x.CONTEUDO_XML, '<tpNF>') + 6, 2) AS VARCHAR(2)) END AS tpnf,
       CASE WHEN x.I_CATALOGO IS NULL THEN NULL
            ELSE CAST(SUBSTRING(x.CONTEUDO_XML, LOCATE(x.CONTEUDO_XML, '<finNFe>') + 8, 2) AS VARCHAR(2)) END AS finnfe,
       CASE WHEN x.I_CATALOGO IS NULL THEN NULL
            ELSE CAST(SUBSTRING(x.CONTEUDO_XML, LOCATE(x.CONTEUDO_XML, '<CFOP>') + 6, 5) AS VARCHAR(5)) END AS cfop,
       CASE WHEN x.I_CATALOGO IS NULL THEN NULL
            ELSE CAST(SUBSTRING(x.CONTEUDO_XML, LOCATE(x.CONTEUDO_XML, '<cStat>') + 7, 4) AS VARCHAR(4)) END AS cstat
  FROM c
  LEFT JOIN bethadba.EFATENDIMENTO_NFE_XML_V2 x ON x.I_CATALOGO = c.I_CATALOGO
