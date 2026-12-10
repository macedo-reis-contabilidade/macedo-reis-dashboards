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
)
SELECT cnt.codi_emp AS codigo, cnt.esocial_recusados, cnt.esocial_pendentes, cnt.esocial_aceitos, cnt.esocial_ultimo_aceito
  FROM cnt
 WHERE cnt.esocial_recusados > 0 OR cnt.esocial_pendentes > 0 OR cnt.esocial_aceitos > 0
 ORDER BY cnt.codi_emp
