-- dp_afastamentos.sql (versão 6 do pacote, 10/12/2026, os prazos do DP no vigia): o afastamento que passa de 15
-- dias. A foto do dia, uma vez por rodada: uma linha por empresa, já somada, só das empresas com algum número maior que
-- zero. Um parâmetro: o dia da leitura (date). Só contagens: quantos, nunca quem, e nunca o tipo (dado de saúde do
-- funcionário de um cliente: no sistema, só o DP e os sócios leem, e o aviso do vigia não diz o tipo — a decisão do
-- Samuel de 10/12/2026). Escrita pelo pedreiro na fila de 10/12/2026 (o rascunho e os números em
-- docs/FILA-CODE-2026-12-10-DP-DUVIDAS.md).
-- Tabelas: bethadba.FOAFASTAMENTOS ("AFASTAMENTOS DOS EMPREGADOS": DATA_REAL "Data Real", o início; DATA_FIM "Data
-- fim", o último dia afastado; I_AFASTAMENTOS, o tipo) e bethadba.FOAFASTAMENTOS_TIPOS ("TIPOS DE AFASTAMENTOS", a
-- descrição dos códigos); os ativos e o corte das empresas, como o jornadas.sql (bethadba.foempregados,
-- bethadba.forescisoes, bethadba.fobasesserv, bethadba.geempre).
-- Aberto no dia: o DATA_REAL até o dia e o DATA_FIM vazio ou a partir do dia (o DATA_FIM é o último dia afastado: o
--   próprio dia conta, como o >= do jornadas.sql e do folha.sql), fora os tipos 1 (Trabalhando), 8
--   (Demitido), 9 (Férias), 23 (Transferido), 52 e 53 — a regra do afastados do jornadas.sql e do folha.sql.
-- Doença e acidente: os tipos da tabela do Domínio com doença, doença profissional ou acidente de trabalho, até ou
--   acima de 15 (ou 30) dias, o novo afastamento da mesma doença ou do mesmo acidente, a conversão, os da Covid-19 e os
--   "previdenciário" (3, 6, 10, 12, 17, 18, 37, 38, 42 a 45, 49 a 51, 54 a 56, 61 a 70, 72, 73 e 81 a 88; o 46, o
--   71 e o 74 a 80 não existem na tabela). A aposentadoria por invalidez (14, 15 e 16) fica nos outros: o contrato
--   está suspenso, fora dos 15 dias que a empresa paga.
-- O começo: o mesmo afastamento lançado em linhas emendadas (a linha de doença ou acidente que começa no dia do fim de
--   outra do mesmo empregado, ou no dia seguinte: o "Novo afast. mesma doença" de cada atestado novo) conta desde o
--   DATA_REAL da primeira linha da cadeia. A volta depois de uma folga (de 2 a 60 dias: Decreto 3.048/1999, art. 75,
--   §§ 3º e 4º, a conferir) conta sozinha, pelo próprio começo: o Domínio liga a volta só pelo tipo ("Novo afast."),
--   sem dizer qual é o anterior, e a marca de somar os dias do anterior (SOMAR_DIAS_AFASTAMENTO_ANTERIOR) não está em
--   nenhum. A cadeia volta até 50 linhas (cada uma volta pelo menos um dia: no 50º elo o começo já está no
--   afast_longos), bem abaixo do limite de iterações padrão do SQL Anywhere (100). Em 09/12/2026, nenhuma linha de
--   doença sobreposta a outra nem anterior sem o DATA_FIM: a cadeia liga só a que termina no dia ou na véspera.
-- O dia: o dia do afastamento, com o começo como o 1º dia (DATEDIFF + 1, como o Domínio conta o DATA_FIM, pelos dois
--   extremos). O 16º dia, de quando o INSS paga (Lei 8.213/1991, art. 60, § 3º), é o DATEDIFF 15. O empregado com dois
--   afastamentos abertos conta uma vez: no de doença ou acidente de começo mais recente, se tiver; senão, nos outros.
-- afast_10_a_15: de doença ou acidente, do 10º ao 15º dia (o 16º dia chega em 1 a 6 dias).
-- afast_16_a_45: os mesmos, do 16º ao 45º dia (o INSS já paga; o pedido do benefício já devia ter ido).
-- afast_longos: os mesmos, do 46º dia em diante.
-- afast_outros: os abertos dos outros tipos (a licença-maternidade, o serviço militar, a aposentadoria por invalidez…).
-- Fora: o de doença ou acidente com menos de 10 dias (nenhuma coluna).
WITH RECURSIVE p AS (SELECT CAST(? AS DATE) AS hoje),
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
    SELECT e.codi_emp, e.i_empregados
      FROM bethadba.foempregados e, mm
     WHERE COALESCE(e.CATEGORIA_ESOCIAL_EMPREGADO, e.CATEGORIA_ESOCIAL) BETWEEN 101 AND 111
       AND (CASE WHEN e.emprego_ant IN (2, 3, 4) AND e.data_transf > e.admissao
                 THEN e.data_transf ELSE e.admissao END) <= mm.hoje
       AND NOT EXISTS (SELECT 1 FROM bethadba.forescisoes r
                        WHERE r.codi_emp = e.codi_emp AND r.i_empregados = e.i_empregados
                          AND r.tipo = 1 AND r.demissao <= mm.hoje)
       AND e.codi_emp IN (SELECT x.codi_emp FROM empresas x)
),
doenca AS (
    SELECT a.CODI_EMP AS codi_emp, a.I_EMPREGADOS AS i_empregados, a.DATA_REAL AS ini, a.DATA_FIM AS fim
      FROM bethadba.FOAFASTAMENTOS a
     WHERE a.I_AFASTAMENTOS IN (3, 6, 10, 12, 17, 18, 37, 38, 42, 43, 44, 45, 49, 50, 51, 54, 55, 56,
                                61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 72, 73,
                                81, 82, 83, 84, 85, 86, 87, 88)
       AND EXISTS (SELECT 1 FROM emp WHERE emp.codi_emp = a.CODI_EMP AND emp.i_empregados = a.I_EMPREGADOS)
),
ab AS (
    SELECT a.CODI_EMP AS codi_emp, a.I_EMPREGADOS AS i_empregados, a.DATA_REAL AS ini,
           CASE WHEN a.I_AFASTAMENTOS IN (3, 6, 10, 12, 17, 18, 37, 38, 42, 43, 44, 45, 49, 50, 51, 54, 55, 56,
                                          61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 72, 73,
                                          81, 82, 83, 84, 85, 86, 87, 88)
                THEN 1 ELSE 0 END AS e_doenca
      FROM bethadba.FOAFASTAMENTOS a, mm
     WHERE a.DATA_REAL <= mm.hoje
       AND (a.DATA_FIM IS NULL OR a.DATA_FIM >= mm.hoje)
       AND a.I_AFASTAMENTOS NOT IN (1, 8, 9, 23, 52, 53)
       AND EXISTS (SELECT 1 FROM emp WHERE emp.codi_emp = a.CODI_EMP AND emp.i_empregados = a.I_EMPREGADOS)
),
cadeia (codi_emp, i_empregados, aberto, ini, nivel) AS (
    SELECT ab.codi_emp, ab.i_empregados, ab.ini, ab.ini, 0
      FROM ab
     WHERE ab.e_doenca = 1
    UNION ALL
    SELECT c.codi_emp, c.i_empregados, c.aberto, d.ini, c.nivel + 1
      FROM cadeia c, doenca d
     WHERE d.codi_emp = c.codi_emp AND d.i_empregados = c.i_empregados
       AND d.ini < c.ini AND d.fim BETWEEN DATEADD(day, -1, c.ini) AND c.ini
       AND c.nivel < 50
),
inicio AS (
    SELECT cadeia.codi_emp, cadeia.i_empregados, cadeia.aberto, MIN(cadeia.ini) AS ini_cadeia
      FROM cadeia
     GROUP BY cadeia.codi_emp, cadeia.i_empregados, cadeia.aberto
),
pess AS (
    SELECT ab.codi_emp, ab.i_empregados, MAX(i.ini_cadeia) AS ini_doenca,
           MAX(CASE WHEN i.ini_cadeia < i.aberto THEN 1 ELSE 0 END) AS em_cadeia
      FROM ab LEFT OUTER JOIN inicio i
             ON i.codi_emp = ab.codi_emp AND i.i_empregados = ab.i_empregados AND i.aberto = ab.ini AND ab.e_doenca = 1
     GROUP BY ab.codi_emp, ab.i_empregados
)
,
cnt AS (
    SELECT pess.codi_emp,
           SUM(CASE WHEN DATEDIFF(day, pess.ini_doenca, mm.hoje) + 1 BETWEEN 10 AND 15 THEN 1 ELSE 0 END) AS afast_10_a_15,
           SUM(CASE WHEN DATEDIFF(day, pess.ini_doenca, mm.hoje) + 1 BETWEEN 16 AND 45 THEN 1 ELSE 0 END) AS afast_16_a_45,
           SUM(CASE WHEN DATEDIFF(day, pess.ini_doenca, mm.hoje) + 1 > 45 THEN 1 ELSE 0 END) AS afast_longos,
           SUM(CASE WHEN pess.ini_doenca IS NULL THEN 1 ELSE 0 END) AS afast_outros
      FROM pess, mm
     GROUP BY pess.codi_emp
)
SELECT cnt.codi_emp AS codigo, cnt.afast_10_a_15, cnt.afast_16_a_45, cnt.afast_longos, cnt.afast_outros
  FROM cnt
 WHERE cnt.afast_10_a_15 > 0 OR cnt.afast_16_a_45 > 0 OR cnt.afast_longos > 0 OR cnt.afast_outros > 0
 ORDER BY cnt.codi_emp
