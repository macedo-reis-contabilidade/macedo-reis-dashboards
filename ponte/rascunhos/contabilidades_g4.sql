-- contabilidades_g4.sql (rascunho da fila de 10/12/2026, o grupo 4: as empresas sem a foto do andamento; a ponte NÃO
-- lê): só contagens, de todo o tempo, do código da empresa no Domínio — os lançamentos contábeis por ano e origem, com o
-- primeiro e o último dia, e as notas (de saída, de serviço e de entrada) e a folha calculada, por ano. Nada de valor, de
-- histórico nem de pessoa (a folha, só quantas linhas de cálculo). Tabelas: bethadba.ctlancto (data_lan, orig_lan),
-- bethadba.efsaidas, bethadba.efservicos, bethadba.efentradas e bethadba.fobasesserv (fora a simulação). O código da
-- empresa entra no lugar do marcador do corpo na hora de rodar, sem os comentários. A saída fica só no PC.
SELECT 'lancamentos' AS o_que, YEAR(l.data_lan) AS ano, l.orig_lan AS origem, COUNT(*) AS quantos,
       MIN(l.data_lan) AS primeiro_dia, MAX(l.data_lan) AS ultimo_dia
  FROM bethadba.ctlancto l WHERE l.codi_emp = {EMPRESA} GROUP BY YEAR(l.data_lan), l.orig_lan
UNION ALL
SELECT 'notas_saida', YEAR(x.dsai_sai), NULL, COUNT(*), MIN(x.dsai_sai), MAX(x.dsai_sai)
  FROM bethadba.efsaidas x WHERE x.codi_emp = {EMPRESA} GROUP BY YEAR(x.dsai_sai)
UNION ALL
SELECT 'notas_servico', YEAR(y.dser_ser), NULL, COUNT(*), MIN(y.dser_ser), MAX(y.dser_ser)
  FROM bethadba.efservicos y WHERE y.codi_emp = {EMPRESA} GROUP BY YEAR(y.dser_ser)
UNION ALL
SELECT 'notas_entrada', YEAR(z.dent_ent), NULL, COUNT(*), MIN(z.dent_ent), MAX(z.dent_ent)
  FROM bethadba.efentradas z WHERE z.codi_emp = {EMPRESA} GROUP BY YEAR(z.dent_ent)
UNION ALL
SELECT 'folha', YEAR(b.competencia), NULL, COUNT(*), MIN(b.competencia), MAX(b.competencia)
  FROM bethadba.fobasesserv b WHERE b.codi_emp = {EMPRESA} AND b.SIMULACAO = 0 GROUP BY YEAR(b.competencia)
 ORDER BY 1, 2, 3
