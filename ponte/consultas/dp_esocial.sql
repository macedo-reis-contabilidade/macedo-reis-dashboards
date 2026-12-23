-- dp_esocial.sql (versão 6 do pacote, 10/12/2026, os prazos do DP no vigia): o evento do eSocial recusado. A foto
-- do dia, uma vez por rodada: uma linha por empresa, já somada, só das empresas com algum número maior que zero. Um
-- parâmetro: o dia da leitura (date). Só contagens e datas: nada do evento (nem o XML, nem a descrição da resposta, nem
-- a chave do registro, nem o NIS). Escrita pelo pedreiro na fila de 10/12/2026 (o rascunho e os números em
-- docs/FILA-CODE-2026-12-10-DP-DUVIDAS.md).
-- Tabela: bethadba.FOESOCIAL_DADOS_EVENTOS ("Dados dos eventos para envio ao eSocial": I_EVENTO_ESOCIAL, o código do
-- evento, 1200, 2200, 1299…; VALIDADO "Evento validado (0=Não/1=Sim)"; TABELA_DADOS e CHAVE_TABELA_DADOS, o registro
-- que gerou o evento; COMPETENCIA_CALCULO; DATA_CRIACAO_REGISTRO; DATA_ALTERACAO_REGISTRO, a última alteração (no
-- pendente, quando falta a data de criação); DATA_HORA_CONCLUSAO, a volta do eSocial); o corte das empresas, como o jornadas.sql (bethadba.fobasesserv,
-- bethadba.geempre). O Domínio guarda o envio neste banco, e o reenvio do mesmo registro parece atualizar a mesma
-- linha (só 12 linhas não validadas em 131 mil em 09/12/2026, nenhuma com outra validada do mesmo registro).
-- Recusado: não validado (VALIDADO 0) e com a volta do eSocial (DATA_HORA_CONCLUSAO, "Data/hora da conclusão do
--   evento."), sem um evento validado com a volta depois (DATA_HORA_CONCLUSAO maior: com o reenvio na mesma linha, o
--   código da linha, I_DADOS_EVENTOS, não diz o que veio depois) do mesmo tipo e do mesmo registro (TABELA_DADOS e
--   CHAVE_TABELA_DADOS, "não nulo" no catálogo).
-- O mês do evento: a competência do cálculo (os periódicos), o dia em que foi gerado (DATA_CRIACAO_REGISTRO) ou o dia
--   da volta do eSocial (DATA_HORA_CONCLUSAO, que o reenvio atualiza); entra quando um dos três é do mês do dia ou do
--   anterior (o recusado sem competência e sem data de criação não fica de fora).
-- esocial_recusados: os recusados do mês do dia e do anterior.
-- esocial_pendentes: os gerados não validados (VALIDADO 0) sem a volta do eSocial (DATA_HORA_CONCLUSAO vazia), gerados
--   há mais de 2 dias (o dia da criação, senão o da última alteração; sem nenhum dos dois, conta). O validado sem a
--   volta (a validação manual, a conversão, a importação) não é pendente: nenhum em 09/12/2026.
-- esocial_aceitos: os validados com a volta no mês do dia (até o dia).
-- esocial_ultimo_aceito: o dia da volta do último validado (até o dia). Só sai na empresa com algum dos três números
--   maior que zero (a data não conta como número).
-- Fora: a fila de eventos ainda a gerar (bethadba.FOESOCIAL_FILA_EVENTOS_GERAR, o STATUS 1 Pendente): não foi gerado.
-- A virada da jornada (a ponte 0.12.0, a fila de 22/12/2026; as 42 horas desde 16/12/2026, o S-2206 de todos os ativos
-- até 15/01/2027): as quatro colunas de baixo contam os funcionários ativos de hoje (os do jornadas.sql: a jornada da
-- troca mais recente até hoje, senão a do cadastro), cada um uma vez. A linha da empresa sai também quando uma delas
-- é maior que zero; nela, sem nenhum dos três números de cima, o esocial_ultimo_aceito sai vazio (como antes).
-- A Jornada eSocial: bethadba.FOJORNADAS.JORNADA_ESOCIAL ("Tipo de jornada eSocial"), um código do Domínio que o
--   procedimento do S-2206 do próprio Domínio traduz pro tpJornada: 1→2, 2→3, 3→4, 4→5, 5→6, 6→7, 7→9, 8 a 14→13 a 19.
--   A nova (a que vale desde 16/12/2026: tpJornada 2, 7, 9 e 13 a 19) é o 1, o 6, o 7 e o 8 a 14; a antiga (3 a 6), o
--   2 a 5; e a jornada sem código ou sem cadastro conta como antiga.
-- O S-2206 do empregado: o evento 2206 (TABELA_DADOS FOEMPREGADOS_ALTERACAO_CONTRATUAL) gerado ou com a volta desde
--   01/12/2026; o empregado é o 2º pedaço da CHAVE_TABELA_DADOS ("codi_emp = … AND i_empregados = … AND
--   data_alteracao = …"), lido só no JOIN. Aceito: validado com a volta, da alteração de 16/12/2026 em diante (a data
--   da chave: o S-2206 de outra alteração do começo de dezembro, como a do salário, não é o da virada). Aberto: não
--   validado com a volta e sem um aceito dele com a volta depois (o recusado), ou não validado sem a volta. A fila a
--   gerar não diz o empregado e fica de fora.
-- esocial_jornada_nova e esocial_jornada_antiga: os ativos com a Jornada eSocial nova e com a antiga (a soma das duas é
--   a dos ativos da empresa).
-- esocial_s2206_aceitos: com a jornada nova, um S-2206 aceito e nenhum aberto; o admitido desde 01/12/2026 (a
--   admissão ou, na sucessão e na transferência, a data_transf, como no "ativo") conta pelo S-2200 aceito (TABELA_DADOS
--   FOEMPREGADOS, a chave "codi_emp = … AND i_empregados = …").
-- esocial_s2206_abertos: com um S-2206 aberto.
WITH p AS (SELECT CAST(? AS DATE) AS hoje),
mm AS (SELECT p.hoje, YMD(YEAR(p.hoje), MONTH(p.hoje), 1) AS ini,
              DATEADD(month, -1, YMD(YEAR(p.hoje), MONTH(p.hoje), 1)) AS ini_ant,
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
ev AS (
    SELECT d.CODI_EMP AS codi_emp, mm.hoje,
           CASE WHEN d.VALIDADO = 0 AND d.DATA_HORA_CONCLUSAO IS NOT NULL
                 AND (d.COMPETENCIA_CALCULO >= mm.ini_ant OR d.DATA_CRIACAO_REGISTRO >= mm.ini_ant
                      OR d.DATA_HORA_CONCLUSAO >= mm.ini_ant)
                 AND NOT EXISTS (SELECT 1 FROM bethadba.FOESOCIAL_DADOS_EVENTOS v
                                  WHERE v.CODI_EMP = d.CODI_EMP AND v.I_EVENTO_ESOCIAL = d.I_EVENTO_ESOCIAL
                                    AND v.TABELA_DADOS = d.TABELA_DADOS AND v.CHAVE_TABELA_DADOS = d.CHAVE_TABELA_DADOS
                                    AND v.VALIDADO = 1 AND v.DATA_HORA_CONCLUSAO > d.DATA_HORA_CONCLUSAO)
                THEN 1 ELSE 0 END AS recusado,
           CASE WHEN d.VALIDADO = 0 AND d.DATA_HORA_CONCLUSAO IS NULL
                 AND COALESCE(d.DATA_CRIACAO_REGISTRO, d.DATA_ALTERACAO_REGISTRO, '1900-01-01') < DATEADD(day, -2, mm.hoje)
                THEN 1 ELSE 0 END AS pendente,
           CASE WHEN d.VALIDADO = 1 AND d.DATA_HORA_CONCLUSAO >= mm.ini AND d.DATA_HORA_CONCLUSAO < DATEADD(day, 1, mm.hoje)
                THEN 1 ELSE 0 END AS aceito_mes,
           CASE WHEN d.VALIDADO = 1 AND d.DATA_HORA_CONCLUSAO < DATEADD(day, 1, mm.hoje)
                THEN DATE(d.DATA_HORA_CONCLUSAO) END AS dia_aceito
      FROM bethadba.FOESOCIAL_DADOS_EVENTOS d, mm
     WHERE d.CODI_EMP IN (SELECT x.codi_emp FROM empresas x)
),
cnt AS (
    SELECT ev.codi_emp, SUM(ev.recusado) AS esocial_recusados, SUM(ev.pendente) AS esocial_pendentes,
           SUM(ev.aceito_mes) AS esocial_aceitos, MAX(ev.dia_aceito) AS esocial_ultimo_aceito
      FROM ev
     GROUP BY ev.codi_emp
),
emp AS (
    SELECT e.codi_emp, e.i_empregados,
           CASE WHEN e.emprego_ant IN (2, 3, 4) AND e.data_transf > e.admissao
                THEN e.data_transf ELSE e.admissao END AS inicio,
           COALESCE((SELECT t.I_JORNADA FROM bethadba.FOTROCAS_JORNADAS t
                      WHERE t.CODI_EMP = e.codi_emp AND t.I_EMPREGADOS = e.i_empregados
                        AND t.DATA_TROCA = (SELECT MAX(t2.DATA_TROCA) FROM bethadba.FOTROCAS_JORNADAS t2
                                             WHERE t2.CODI_EMP = e.codi_emp AND t2.I_EMPREGADOS = e.i_empregados
                                               AND t2.DATA_TROCA <= mm.hoje)), e.I_JORNADA) AS jornada
      FROM bethadba.foempregados e, mm
     WHERE COALESCE(e.CATEGORIA_ESOCIAL_EMPREGADO, e.CATEGORIA_ESOCIAL) BETWEEN 101 AND 111
       AND (CASE WHEN e.emprego_ant IN (2, 3, 4) AND e.data_transf > e.admissao
                 THEN e.data_transf ELSE e.admissao END) <= mm.hoje
       AND NOT EXISTS (SELECT 1 FROM bethadba.forescisoes r
                        WHERE r.codi_emp = e.codi_emp AND r.i_empregados = e.i_empregados
                          AND r.tipo = 1 AND r.demissao <= mm.hoje)
       AND e.codi_emp IN (SELECT x.codi_emp FROM empresas x)
),
vir AS (
    SELECT d.CODI_EMP AS codi_emp, d.I_EVENTO_ESOCIAL AS evento, d.VALIDADO AS validado,
           d.DATA_HORA_CONCLUSAO AS volta,
           CASE WHEN LOCATE(d.CHAVE_TABELA_DADOS, 'DATE(''') > 0
                THEN CAST(SUBSTR(d.CHAVE_TABELA_DADOS, LOCATE(d.CHAVE_TABELA_DADOS, 'DATE(''') + 6, 10) AS DATE)
           END AS data_alteracao,
           CAST(SUBSTR(d.CHAVE_TABELA_DADOS, LOCATE(d.CHAVE_TABELA_DADOS, 'i_empregados = ') + 15,
                       LOCATE(d.CHAVE_TABELA_DADOS || ' ', ' ', LOCATE(d.CHAVE_TABELA_DADOS, 'i_empregados = ') + 15)
                       - LOCATE(d.CHAVE_TABELA_DADOS, 'i_empregados = ') - 15) AS INTEGER) AS empregado
      FROM bethadba.FOESOCIAL_DADOS_EVENTOS d
     WHERE ((d.I_EVENTO_ESOCIAL = 2206 AND d.TABELA_DADOS = 'FOEMPREGADOS_ALTERACAO_CONTRATUAL')
            OR (d.I_EVENTO_ESOCIAL = 2200 AND d.TABELA_DADOS = 'FOEMPREGADOS'))
       AND LOCATE(d.CHAVE_TABELA_DADOS, 'i_empregados = ') > 0
       AND (d.DATA_CRIACAO_REGISTRO >= '2026-12-01' OR d.DATA_HORA_CONCLUSAO >= '2026-12-01')
       AND d.CODI_EMP IN (SELECT x.codi_emp FROM empresas x)
),
sit AS (
    SELECT v.codi_emp, v.empregado,
           MAX(CASE WHEN v.evento = 2206 AND v.validado = 1 AND v.volta IS NOT NULL
                     AND v.data_alteracao >= '2026-12-16' THEN 1 ELSE 0 END) AS aceito_2206,
           MAX(CASE WHEN v.evento = 2200 AND v.validado = 1 AND v.volta IS NOT NULL THEN 1 ELSE 0 END) AS aceito_2200,
           MAX(CASE WHEN v.evento = 2206 AND v.validado = 0
                     AND (v.volta IS NULL
                          OR NOT EXISTS (SELECT 1 FROM vir a
                                          WHERE a.codi_emp = v.codi_emp AND a.empregado = v.empregado
                                            AND a.evento = 2206 AND a.validado = 1 AND a.volta > v.volta))
                    THEN 1 ELSE 0 END) AS aberto_2206
      FROM vir v
     GROUP BY v.codi_emp, v.empregado
),
ativo AS (
    SELECT emp.codi_emp,
           CASE WHEN j.JORNADA_ESOCIAL IN (1, 6, 7, 8, 9, 10, 11, 12, 13, 14) THEN 1 ELSE 0 END AS nova,
           CASE WHEN emp.inicio >= '2026-12-01' THEN 1 ELSE 0 END AS admitido,
           COALESCE(s.aceito_2206, 0) AS aceito_2206, COALESCE(s.aceito_2200, 0) AS aceito_2200,
           COALESCE(s.aberto_2206, 0) AS aberto_2206
      FROM emp
      LEFT JOIN bethadba.FOJORNADAS j ON j.CODI_EMP = emp.codi_emp AND j.I_JORNADA = emp.jornada
      LEFT JOIN sit s ON s.codi_emp = emp.codi_emp AND s.empregado = emp.i_empregados
),
jor AS (
    SELECT ativo.codi_emp, SUM(ativo.nova) AS esocial_jornada_nova, SUM(1 - ativo.nova) AS esocial_jornada_antiga,
           SUM(CASE WHEN ativo.nova = 1 AND ativo.aberto_2206 = 0
                     AND (ativo.aceito_2206 = 1 OR (ativo.admitido = 1 AND ativo.aceito_2200 = 1))
                    THEN 1 ELSE 0 END) AS esocial_s2206_aceitos,
           SUM(ativo.aberto_2206) AS esocial_s2206_abertos
      FROM ativo
     GROUP BY ativo.codi_emp
),
cod AS (SELECT cnt.codi_emp FROM cnt UNION SELECT jor.codi_emp FROM jor)
SELECT cod.codi_emp AS codigo,
       COALESCE(cnt.esocial_recusados, 0) AS esocial_recusados,
       COALESCE(cnt.esocial_pendentes, 0) AS esocial_pendentes,
       COALESCE(cnt.esocial_aceitos, 0) AS esocial_aceitos,
       CASE WHEN cnt.esocial_recusados > 0 OR cnt.esocial_pendentes > 0 OR cnt.esocial_aceitos > 0
            THEN cnt.esocial_ultimo_aceito END AS esocial_ultimo_aceito,
       COALESCE(jor.esocial_jornada_nova, 0) AS esocial_jornada_nova,
       COALESCE(jor.esocial_jornada_antiga, 0) AS esocial_jornada_antiga,
       COALESCE(jor.esocial_s2206_aceitos, 0) AS esocial_s2206_aceitos,
       COALESCE(jor.esocial_s2206_abertos, 0) AS esocial_s2206_abertos
  FROM cod
  LEFT JOIN cnt ON cnt.codi_emp = cod.codi_emp
  LEFT JOIN jor ON jor.codi_emp = cod.codi_emp
 WHERE cnt.esocial_recusados > 0 OR cnt.esocial_pendentes > 0 OR cnt.esocial_aceitos > 0
    OR jor.esocial_jornada_nova > 0 OR jor.esocial_jornada_antiga > 0 OR jor.esocial_s2206_aceitos > 0
    OR jor.esocial_s2206_abertos > 0
 ORDER BY cod.codi_emp
