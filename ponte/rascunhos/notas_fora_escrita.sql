-- notas_fora_escrita.sql (rascunho da fila de 23/12/2026, as notas de venda que estão no catálogo e não foram lançadas):
-- as chaves das notas que a escrita fiscal de UM código do Domínio tem, de saída (bethadba.efsaidas) e de entrada
-- (bethadba.efentradas), emitidas num mês (a emissão, ou a data de saída ou de entrada quando ela falta, como no
-- numeracao_notas.sql). Os três parâmetros são o código da empresa e o primeiro e o último dia do mês. Toda situação
-- entra: a nota cancelada lançada também é "lançada". A chave só serve pra comparar no PC com o catálogo da Domínio
-- Atendimento: não sai dele. A emissão vai junto, pra saber até que dia a importação de cada série foi.
WITH p AS (SELECT CAST(? AS INTEGER) AS emp, CAST(? AS DATE) AS ini, CAST(? AS DATE) AS fim)
SELECT 'S' AS livro,
       TRIM(s.chave_nfe_sai) AS chave,
       COALESCE(s.ddoc_sai, s.dsai_sai) AS emissao
  FROM bethadba.efsaidas s
  JOIN p ON s.codi_emp = p.emp
 WHERE COALESCE(s.ddoc_sai, s.dsai_sai) BETWEEN p.ini AND p.fim
   AND LENGTH(TRIM(s.chave_nfe_sai)) = 44
UNION ALL
SELECT 'E',
       TRIM(e.chave_nfe_ent),
       COALESCE(e.ddoc_ent, e.dent_ent)
  FROM bethadba.efentradas e
  JOIN p ON e.codi_emp = p.emp
 WHERE COALESCE(e.ddoc_ent, e.dent_ent) BETWEEN p.ini AND p.fim
   AND LENGTH(TRIM(e.chave_nfe_ent)) = 44
