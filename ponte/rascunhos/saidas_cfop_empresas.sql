-- saidas_cfop_empresas.sql (rascunho da fila de 08/12/2026, os produtos das notas de saída por CFOP): todas as empresas
-- do Domínio (bethadba.geempre), uma linha por código, com o documento como o Domínio guarda (cgce_emp, com os zeros da
-- frente; tins_emp 1 = CNPJ) e a razão social (razao_emp; vazia, o nome curto). Só pra achar as raízes do CNPJ e o nome
-- da pasta no PC: nada disto sai do PC.
SELECT e.codi_emp AS codigo,
       NULLIF(TRIM(e.cgce_emp), '') AS documento,
       e.tins_emp AS tipo,
       COALESCE(NULLIF(TRIM(e.razao_emp), ''), TRIM(e.nome_emp)) AS razao
  FROM bethadba.geempre e
 ORDER BY e.codi_emp
