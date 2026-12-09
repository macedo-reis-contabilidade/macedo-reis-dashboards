-- saidas_cfop_cat_chave.sql (rascunho da fila de 08/12/2026, item 2.1): as notas de saída da escrita fiscal de UM código
-- do Domínio num mês que o catálogo da Domínio Atendimento tem, pela chave (a nota do catálogo de qualquer mês de
-- emissão). Os três parâmetros são o código da empresa, o primeiro e o último dia do mês. O mesmo jeito do
-- notas_xml.sql da ponte: as notas da escrita do mês (bethadba.efsaidas pela dsai_sai, fora a cancelada, denegada e
-- inutilizada, com a chave de 44) e o catálogo filtrado pela empresa e pelo TIPO 2 antes de ligar pela chave; o XML
-- (bethadba.EFATENDIMENTO_NFE_XML_V2) só pela chave da linha, sem ler o XML. A chave só serve pra contar no PC.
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
    SELECT TRIM(c.CHAVE) AS chave, c.I_CATALOGO, c.XML_EXCLUIDO
      FROM bethadba.EFATENDIMENTO_NFE_CATALOGO c
      JOIN p ON c.CODI_EMP = p.emp
     WHERE c.TIPO = 2
)
SELECT n.chave AS chave,
       c.XML_EXCLUIDO AS excluido,
       CASE WHEN x.I_CATALOGO IS NULL THEN 0 ELSE 1 END AS na_xml_v2
  FROM n
  JOIN c ON c.chave = n.chave
  LEFT JOIN bethadba.EFATENDIMENTO_NFE_XML_V2 x ON x.I_CATALOGO = c.I_CATALOGO
