-- dp_experiencia.sql (versão 6 do pacote, 10/12/2026, os prazos do DP no vigia): o contrato de experiência que
-- termina. A foto do dia, uma vez por rodada: uma linha por empresa, já somada, só das empresas com algum número maior
-- que zero. Um parâmetro: o dia da leitura (date). Só contagens e uma data: quantos, nunca quem. Escrita pelo pedreiro
-- na fila de 10/12/2026 (o rascunho e os números em docs/FILA-CODE-2026-12-10-DP-DUVIDAS.md); a janela de 30 dias da
-- experiência vencida e o dia do próximo fim entraram com a decisão do Samuel, no mesmo dia.
-- Tabela: bethadba.foempregados ("Empregados - Cadastro": contr_exper "Contrato de Experiência: 0=Não Possui /
-- 1=Possui", QUANTIDADE_DIAS_CONTRATO_EXPERIENCIA, QUANTIDADE_DIAS_PRORROGACAO_CONTRATO_EXPERIENCIA, fim_praz_det "Fim
-- prazo determinado", pro_praz_det "Prorrogação do prazo determinado"); os ativos e o corte das empresas, como o
-- jornadas.sql (bethadba.forescisoes, bethadba.fobasesserv, bethadba.geempre).
-- No cadastro, o fim do 1º período (fim_praz_det) é a admissão mais os dias menos 1, e o fim da prorrogação
--   (pro_praz_det) é o fim do 1º mais os dias da prorrogação (conferido em 09/12/2026 nos ativos: em 140 dos 142 que
--   têm a prorrogação; os 2 com a data diferente seguem a data). Sem o pro_praz_det e com os dias da prorrogação no
--   cadastro, o fim da prorrogação é o fim do 1º mais esses dias. O fim do último período é o mais tarde entre o fim do
--   1º e o da prorrogação: a prorrogação com a data antes do fim do 1º (erro de cadastro) não encurta o contrato. A
--   marca contr_exper fica 1 depois do fim: o contrato que segue vira por prazo indeterminado (CLT arts. 445 e 451) e o
--   cadastro não muda.
-- Em experiência: contr_exper 1 e o dia até o fim do último período (a prorrogação, ou o 1º sem ela).
-- O período em vigor: o 1º até o fim dele; depois, a prorrogação, até o fim dela.
-- experiencia_10_dias: os ativos em experiência com o fim do período em vigor do dia até o dia mais 10.
-- experiencia_prorrogavel: dentro deles, os do 1º período com o 1º e a prorrogação somando até 90 dias (sem a
--   prorrogação no cadastro, o 1º com menos de 90 dias): ainda dá pra prorrogar (art. 445, parágrafo único).
-- experiencia_proximo_fim: o fim do período em vigor mais próximo, entre os dos 10 dias (o dia do aviso).
-- experiencia_vencida: contr_exper 1 e o fim do último período nos 30 dias antes do dia, sem rescisão (o contrato que
--   seguiu virou por prazo indeterminado). Sem a janela, em 09/12/2026, 133 — quase todos contratos de muito tempo
--   atrás, com a marca deixada como estava; com ela, 6.
-- experiencia_ativos: os ativos em experiência (pra conferência).
-- Fora: o cadastro com contr_exper 1 e sem o fim_praz_det (sem a data não há período; nenhum nos ativos em
--   09/12/2026); o aviso de vencimento do Domínio (bethadba.FOAVISOSVENCIMENTOS, o TIPO 5), não usado: o cadastro já
--   tem as datas.
WITH p AS (SELECT CAST(? AS DATE) AS hoje),
mm AS (SELECT p.hoje, YMD(YEAR(p.hoje), MONTH(p.hoje), 1) AS ini,
              DATEADD(day, -1, DATEADD(month, 1, YMD(YEAR(p.hoje), MONTH(p.hoje), 1))) AS fim FROM p),
calc AS (
    SELECT b.codi_emp
      FROM bethadba.fobasesserv b, mm
     WHERE b.competencia BETWEEN mm.ini AND mm.fim AND b.tipo_process = 11 AND b.simulacao = 0
     GROUP BY b.codi_emp
),
empresas AS (
    SELECT g.codi_emp FROM bethadba.geempre g WHERE UPPER(TRIM(g.stat_emp)) IN ('A', 'M', 'C', 'B')
    UNION
    SELECT c.codi_emp FROM calc c
),
emp AS (
    SELECT e.codi_emp,
           e.fim_praz_det AS fim1,
           COALESCE(e.pro_praz_det,
                    CASE WHEN COALESCE(e.QUANTIDADE_DIAS_PRORROGACAO_CONTRATO_EXPERIENCIA, 0) > 0
                         THEN DATEADD(day, e.QUANTIDADE_DIAS_PRORROGACAO_CONTRATO_EXPERIENCIA, e.fim_praz_det) END) AS fim2,
           e.QUANTIDADE_DIAS_CONTRATO_EXPERIENCIA AS d1,
           e.QUANTIDADE_DIAS_PRORROGACAO_CONTRATO_EXPERIENCIA AS d2,
           mm.hoje
      FROM bethadba.foempregados e, mm
     WHERE e.contr_exper = 1
       AND e.fim_praz_det IS NOT NULL
       AND COALESCE(e.CATEGORIA_ESOCIAL_EMPREGADO, e.CATEGORIA_ESOCIAL) BETWEEN 101 AND 111
       AND (CASE WHEN e.emprego_ant IN (2, 3, 4) AND e.data_transf > e.admissao
                 THEN e.data_transf ELSE e.admissao END) <= mm.hoje
       AND NOT EXISTS (SELECT 1 FROM bethadba.forescisoes r
                        WHERE r.codi_emp = e.codi_emp AND r.i_empregados = e.i_empregados
                          AND r.tipo = 1 AND r.demissao <= mm.hoje)
       AND e.codi_emp IN (SELECT x.codi_emp FROM empresas x)
),
v AS (
    SELECT codi_emp, hoje, CASE WHEN fim2 > fim1 THEN fim2 ELSE fim1 END AS fim_ultimo,
           CASE WHEN hoje <= fim1 THEN fim1 WHEN fim2 IS NOT NULL AND hoje <= fim2 THEN fim2 END AS fim_vigor,
           CASE WHEN hoje <= fim1 AND d1 < 90 AND d1 + COALESCE(d2, 0) <= 90 THEN 1 ELSE 0 END AS prorrogavel
      FROM emp
),
cnt AS (
    SELECT codi_emp,
           SUM(CASE WHEN fim_vigor BETWEEN hoje AND DATEADD(day, 10, hoje) THEN 1 ELSE 0 END) AS experiencia_10_dias,
           SUM(CASE WHEN fim_vigor BETWEEN hoje AND DATEADD(day, 10, hoje) THEN prorrogavel ELSE 0 END)
               AS experiencia_prorrogavel,
           SUM(CASE WHEN fim_ultimo < hoje AND fim_ultimo >= DATEADD(day, -30, hoje) THEN 1 ELSE 0 END)
               AS experiencia_vencida,
           SUM(CASE WHEN fim_vigor IS NOT NULL THEN 1 ELSE 0 END) AS experiencia_ativos,
           MIN(CASE WHEN fim_vigor BETWEEN hoje AND DATEADD(day, 10, hoje) THEN fim_vigor END) AS experiencia_proximo_fim
      FROM v
     GROUP BY codi_emp
)
SELECT codi_emp AS codigo, experiencia_10_dias, experiencia_prorrogavel, experiencia_vencida, experiencia_ativos,
       experiencia_proximo_fim
  FROM cnt
 WHERE experiencia_10_dias > 0 OR experiencia_vencida > 0 OR experiencia_ativos > 0
 ORDER BY codi_emp
