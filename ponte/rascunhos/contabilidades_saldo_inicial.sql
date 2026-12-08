-- contabilidades_saldo_inicial.sql (rascunho da fila de 07/12/2026, as contabilidades dos grupos 1 e 2; a ponte NÃO
-- lê): o saldo de cada conta da empresa no fim do mês antes da referência (débitos menos créditos de todos os
-- lançamentos até o dia do parâmetro, com o zeramento, como no saldos.sql). Os meses seguintes saem do
-- contabilidades_dia.sql, somados no PC. O teste_saldo_inicial.sql de 17/11 com o dia em parâmetro (os dois ? são o
-- mesmo dia). A saída fica só no PC. Tabela: bethadba.ctlancto.
WITH p AS (SELECT CAST(? AS DATE) AS ate, CAST(? AS DATE) AS ate2),
mv AS (
    SELECT l.cdeb_lan AS cta, l.vlor_lan AS v FROM bethadba.ctlancto l, p
     WHERE l.codi_emp = {EMPRESA} AND l.data_lan <= p.ate AND l.cdeb_lan <> 0
    UNION ALL
    SELECT l.ccre_lan, -l.vlor_lan FROM bethadba.ctlancto l, p
     WHERE l.codi_emp = {EMPRESA} AND l.data_lan <= p.ate2 AND l.ccre_lan <> 0
)
SELECT mv.cta AS reduzido, CAST(SUM(mv.v) AS NUMERIC(15,2)) AS saldo, COUNT(*) AS pernas
  FROM mv GROUP BY mv.cta ORDER BY mv.cta
