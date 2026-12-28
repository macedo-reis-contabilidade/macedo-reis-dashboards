-- catalogo_chaves.sql: das notas que a conferência do catálogo não achou na escrita do mês (ponte/catalogo.py, 28/12/2026),
-- quais estão na escrita de UM código do Domínio com outra data (S na saída, E na entrada) e quais têm o cancelamento no
-- catálogo, de qualquer dia (C). O primeiro parâmetro é o código da empresa; depois, as chaves, três vezes (a ponte troca
-- cada __CHAVES__ por um ? por chave, até 100 de cada vez). Só a chave e a letra.
WITH p AS (SELECT CAST(? AS INTEGER) AS emp)
SELECT 'S' AS onde,
       TRIM(s.chave_nfe_sai) AS chave
  FROM bethadba.efsaidas s
  JOIN p ON s.codi_emp = p.emp
 WHERE TRIM(s.chave_nfe_sai) IN (__CHAVES__)
UNION ALL
SELECT 'E',
       TRIM(e.chave_nfe_ent)
  FROM bethadba.efentradas e
  JOIN p ON e.codi_emp = p.emp
 WHERE TRIM(e.chave_nfe_ent) IN (__CHAVES__)
UNION ALL
SELECT 'C',
       TRIM(c.CHAVE)
  FROM bethadba.EFATENDIMENTO_NFE_CATALOGO c
  JOIN p ON c.CODI_EMP = p.emp
 WHERE c.TIPO = 3
   AND TRIM(c.CHAVE) IN (__CHAVES__)
