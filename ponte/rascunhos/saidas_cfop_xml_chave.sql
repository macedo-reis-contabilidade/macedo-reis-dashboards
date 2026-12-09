-- saidas_cfop_xml_chave.sql (rascunho da fila de 08/12/2026, item 3.1): o XML guardado das notas de saída da escrita
-- fiscal de UM código do Domínio num mês, pela chave (a nota emitida em outro mês, que o saidas_cfop_xml.sql não pega).
-- Os três parâmetros são o código da empresa, o primeiro e o último dia do mês. O mesmo jeito do notas_xml.sql da ponte:
-- as notas da escrita do mês (bethadba.efsaidas pela dsai_sai, fora a cancelada, denegada e inutilizada, com a chave de
-- 44) e o catálogo filtrado pela empresa, pelo TIPO 2 e pelo XML_EXCLUIDO 0 antes de ligar pela chave e, depois, à
-- bethadba.EFATENDIMENTO_NFE_XML_V2. Só a nota emitida fora do mês: a do mês já veio pelo saidas_cfop_xml.sql. O XML
-- vem compactado (o COMPRESS, gzip, como no saidas_cfop_xml.sql) e vai pro PC como está, nunca pro repositório nem pra
-- conversa.
WITH p AS (SELECT CAST(? AS INTEGER) AS emp, CAST(? AS DATE) AS ini, CAST(? AS DATE) AS fim),
n AS (
    SELECT DISTINCT TRIM(s.chave_nfe_sai) AS chave
      FROM bethadba.efsaidas s
      JOIN p ON s.codi_emp = p.emp
     WHERE s.dsai_sai BETWEEN p.ini AND p.fim
       AND COALESCE(s.situacao_sai, 0) NOT IN (2, 3, 4, 5)
       AND COALESCE(s.cancelada_sai, 'N') <> 'S'
       AND LENGTH(TRIM(s.chave_nfe_sai)) = 44
),
c AS (
    SELECT TRIM(c.CHAVE) AS chave, c.I_CATALOGO
      FROM bethadba.EFATENDIMENTO_NFE_CATALOGO c
      JOIN p ON c.CODI_EMP = p.emp
     WHERE c.TIPO = 2
       AND c.XML_EXCLUIDO = 0
       AND c.EMISSAO NOT BETWEEN p.ini AND p.fim
)
SELECT n.chave AS chave,
       COMPRESS(x.CONTEUDO_XML, 'gzip') AS conteudo
  FROM n
  JOIN c ON c.chave = n.chave
  JOIN bethadba.EFATENDIMENTO_NFE_XML_V2 x ON x.I_CATALOGO = c.I_CATALOGO
 ORDER BY n.chave
