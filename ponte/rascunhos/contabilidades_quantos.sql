-- contabilidades_quantos.sql (rascunho da fila de 07/12/2026, as contabilidades dos grupos 1 e 2; a ponte NÃO lê):
-- quantos lançamentos a empresa tem entre os dois parâmetros — pra escolher, entre os códigos do Domínio de uma empresa
-- do sistema (quase sempre um), o que tem a contabilidade. Só a contagem. Tabela: bethadba.ctlancto.
WITH p AS (SELECT CAST(? AS DATE) AS ini, CAST(? AS DATE) AS fim)
SELECT COUNT(*) AS lancamentos
  FROM bethadba.ctlancto l, p
 WHERE l.codi_emp = {EMPRESA} AND l.data_lan BETWEEN p.ini AND p.fim
