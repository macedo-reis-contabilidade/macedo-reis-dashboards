-- contabilidades_notas.sql (rascunho da fila de 07/12/2026, as contabilidades dos grupos 1 e 2; a ponte NÃO lê): as
-- notas de entrada e de saída da empresa na escrita fiscal, por mês, entre os dois parâmetros — pra comparar com o que
-- a integração lançou na contabilidade (a nota em dobro ou que não entrou) e pra dizer o mês sem movimento. O
-- teste_acertos_notas.sql de 17/11 com o período em parâmetro; as tabelas e as regras do ponte/consultas/fiscal.sql:
-- bethadba.efentradas (com o serviço tomado), bethadba.efsaidas e bethadba.efservicos (o serviço prestado, desde a
-- revisão do fim, em 08/12: a empresa de serviço não tinha nota nenhuma), a nota pela espécie, série, subsérie, número
-- e o fornecedor ou o cliente (com M ou S na frente, pra uma saída e um serviço não se juntarem); fora a cancelada, a
-- denegada e a inutilizada; o valor contábil. Só a contagem e a soma. A saída fica só no PC.
WITH p AS (SELECT CAST(? AS DATE) AS ini, CAST(? AS DATE) AS fim),
e AS (
    SELECT DATEFORMAT(x.dent_ent, 'yyyy-mm') AS mes,
           STRING(x.codi_esp, '|', x.seri_ent, '|', x.sub_serie_ent, '|', x.nume_ent, '|', x.codi_for) AS chave,
           COALESCE(x.vcon_ent, 0) AS v
      FROM bethadba.efentradas x, p
     WHERE x.codi_emp = {EMPRESA} AND x.dent_ent BETWEEN p.ini AND p.fim
       AND COALESCE(x.situacao_ent, 0) NOT IN (2, 3, 4, 5)
),
s AS (
    SELECT DATEFORMAT(x.dsai_sai, 'yyyy-mm') AS mes,
           STRING('M|', x.codi_esp, '|', x.seri_sai, '|', x.sub_serie_sai, '|', x.nume_sai, '|', x.codi_cli) AS chave,
           COALESCE(x.vcon_sai, 0) AS v
      FROM bethadba.efsaidas x, p
     WHERE x.codi_emp = {EMPRESA} AND x.dsai_sai BETWEEN p.ini AND p.fim
       AND COALESCE(x.situacao_sai, 0) NOT IN (2, 3, 4, 5) AND COALESCE(x.cancelada_sai, 'N') <> 'S'
    UNION ALL
    SELECT DATEFORMAT(y.dser_ser, 'yyyy-mm'),
           STRING('S|', y.codi_esp, '|', y.seri_ser, '|', y.sub_serie_ser, '|', y.nume_ser, '|', y.codi_cli),
           COALESCE(y.vcon_ser, 0)
      FROM bethadba.efservicos y, p
     WHERE y.codi_emp = {EMPRESA} AND y.dser_ser BETWEEN p.ini AND p.fim
       AND COALESCE(y.situacao_ser, 0) NOT IN (2, 3, 4, 5) AND COALESCE(y.cancelada_ser, 'N') <> 'S'
),
ek AS (SELECT mes, chave, COUNT(*) AS n, SUM(v) AS v FROM e GROUP BY mes, chave),
sk AS (SELECT mes, chave, COUNT(*) AS n, SUM(v) AS v FROM s GROUP BY mes, chave)
SELECT 'entrada' AS tipo, mes, COUNT(*) AS notas, SUM(n) AS linhas, SUM(CASE WHEN n > 1 THEN 1 ELSE 0 END) AS com_varias,
       CAST(SUM(v) AS NUMERIC(15,2)) AS soma
  FROM ek GROUP BY mes
UNION ALL
SELECT 'saida', mes, COUNT(*), SUM(n), SUM(CASE WHEN n > 1 THEN 1 ELSE 0 END), CAST(SUM(v) AS NUMERIC(15,2))
  FROM sk GROUP BY mes
 ORDER BY 1, 2
