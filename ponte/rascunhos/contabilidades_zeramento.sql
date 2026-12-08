-- contabilidades_zeramento.sql (rascunho da fila de 07/12/2026, as contabilidades dos grupos 1 e 2; a ponte NÃO lê):
-- os zeramentos da empresa por ano (a origem 2), pra dizer se o ano de um mês aberto já foi encerrado no Domínio — o
-- lançamento em conta de resultado importado nesse ano pede refazer o zeramento depois. A regra do
-- ponte/consultas/encerramento.sql: o Domínio põe o zeramento no último dia do período encerrado. Só a contagem.
-- Tabela: bethadba.ctlancto (orig_lan 2 = "Zeramento", data_lan, dorig_lan "Data Original").
SELECT YEAR(l.data_lan) AS ano, COUNT(*) AS linhas, MAX(l.data_lan) AS zerado_em, MAX(l.dorig_lan) AS incluido_em
  FROM bethadba.ctlancto l
 WHERE l.codi_emp = {EMPRESA} AND l.orig_lan = 2
 GROUP BY YEAR(l.data_lan)
 ORDER BY 1
