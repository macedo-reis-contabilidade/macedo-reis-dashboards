-- contabilidades_contador.sql (rascunho da fila de 07/12/2026, as contabilidades dos grupos 1 e 2; a ponte NÃO lê): o
-- que o contador lançou (a origem 1) na empresa, entre os dois parâmetros (o primeiro dia da referência e o último do
-- último mês aberto), lançamento a lançamento — sem ler a linha: o dia, as contas, o lote e o tipo dele, o código do
-- histórico padrão (o texto não é lido), a origem do registro e o dia de inclusão, com a contagem e a soma. O
-- teste_contador.sql de 17/11 com o período em parâmetro. A saída fica só no PC.
-- Tabelas: bethadba.ctlancto e bethadba.ctlanctolote ("Lancamento em lote": tipo X um débito pra um crédito, C um
-- crédito pra vários débitos, D um débito pra vários créditos, V vários pra vários).
WITH p AS (SELECT CAST(? AS DATE) AS ini, CAST(? AS DATE) AS fim)
SELECT l.data_lan AS dia, l.codi_lote AS lote, t.tipo AS tipo_lote, l.cdeb_lan AS debito, l.ccre_lan AS credito,
       COALESCE(l.codi_his, 0) AS cod_historico, l.origem_reg, l.dorig_lan AS incluido,
       COUNT(*) AS linhas, CAST(SUM(l.vlor_lan) AS NUMERIC(15,2)) AS soma
  FROM bethadba.ctlancto l
  LEFT JOIN bethadba.ctlanctolote t ON t.codi_emp = l.codi_emp AND t.codi_lote = l.codi_lote, p
 WHERE l.codi_emp = {EMPRESA} AND l.orig_lan = 1 AND l.data_lan BETWEEN p.ini AND p.fim
 GROUP BY l.data_lan, l.codi_lote, t.tipo, l.cdeb_lan, l.ccre_lan, COALESCE(l.codi_his, 0), l.origem_reg, l.dorig_lan
 ORDER BY l.data_lan, l.codi_lote, l.cdeb_lan, l.ccre_lan
