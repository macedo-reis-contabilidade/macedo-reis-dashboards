-- catalogo_saidas.sql: as notas que o catálogo da Domínio Atendimento (bethadba.EFATENDIMENTO_NFE_CATALOGO) tem como saída
-- de UM código do Domínio, emitidas num mês (TIPO 2), e os cancelamentos do mesmo mês (TIPO 3) — a conferência do catálogo
-- com a escrita (ponte/catalogo.py, 28/12/2026). Os três parâmetros são o código da empresa, o primeiro e o último dia do
-- mês. É a consulta que a fila de 23/12/2026 rodou (ponte/rascunhos/numeracao_catalogo.sql), sem as entradas e sem ligar o
-- XML: quem é o emitente, o modelo e a série o PC tira da chave. A chave só sai do PC quando a nota ficou de fora.
WITH p AS (SELECT CAST(? AS INTEGER) AS emp, CAST(? AS DATE) AS ini, CAST(? AS DATE) AS fim)
SELECT TRIM(c.CHAVE) AS chave,
       c.TIPO AS tipo,
       c.NOTA_CANCELADA AS cancelada,
       c.EMISSAO AS emissao
  FROM bethadba.EFATENDIMENTO_NFE_CATALOGO c
  JOIN p ON c.CODI_EMP = p.emp
 WHERE c.TIPO IN (2, 3)
   AND c.EMISSAO BETWEEN p.ini AND p.fim
