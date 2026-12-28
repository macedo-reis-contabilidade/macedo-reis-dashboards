-- catalogo_escrita.sql: as chaves das notas que a escrita fiscal de UM código do Domínio tem, de saída (bethadba.efsaidas) e
-- de entrada (bethadba.efentradas), emitidas num mês (a emissão, ou a data de saída ou de entrada quando ela falta) — a
-- conferência do catálogo com a escrita (ponte/catalogo.py, 28/12/2026). Os três parâmetros são o código da empresa, o
-- primeiro e o último dia do mês. Toda situação entra: a nota cancelada lançada também está na escrita. As chaves só servem
-- pra comparar no PC com o catálogo: nenhuma destas sai dele.
WITH p AS (SELECT CAST(? AS INTEGER) AS emp, CAST(? AS DATE) AS ini, CAST(? AS DATE) AS fim)
SELECT TRIM(s.chave_nfe_sai) AS chave
  FROM bethadba.efsaidas s
  JOIN p ON s.codi_emp = p.emp
 WHERE COALESCE(s.ddoc_sai, s.dsai_sai) BETWEEN p.ini AND p.fim
   AND LENGTH(TRIM(s.chave_nfe_sai)) = 44
UNION ALL
SELECT TRIM(e.chave_nfe_ent)
  FROM bethadba.efentradas e
  JOIN p ON e.codi_emp = p.emp
 WHERE COALESCE(e.ddoc_ent, e.dent_ent) BETWEEN p.ini AND p.fim
   AND LENGTH(TRIM(e.chave_nfe_ent)) = 44
