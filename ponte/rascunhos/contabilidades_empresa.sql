-- contabilidades_empresa.sql (rascunho da fila de 07/12/2026, as contabilidades dos grupos 1 e 2; a ponte NÃO lê): o
-- documento da empresa no cadastro do Domínio (pra achar o arquivo das guias pagas do Integra e pro registro 0000 do
-- leiaute do importador) e a data do fechamento dos parâmetros da contabilidade (o importador recusa lançamento com data
-- anterior a ela). A saída fica só no PC e não aparece na tela nem em lugar nenhum fora dele.
-- Tabelas: bethadba.geempre (cgce_emp, o documento, char(14); tins_emp, o tipo: 1 CNPJ — a regra do
-- ponte/consultas/empresas.sql) e bethadba.ctparmto ("Parametros": FECHAMENTO_DATA "Data do fechamento", a regra do
-- ponte/consultas/andamento.sql).
SELECT NULLIF(TRIM(e.cgce_emp), '') AS documento, e.tins_emp AS tipo_documento,
       (SELECT FIRST par.FECHAMENTO_DATA FROM bethadba.ctparmto par WHERE par.codi_emp = e.codi_emp) AS fechamento_em
  FROM bethadba.geempre e
 WHERE e.codi_emp = {EMPRESA}
