-- vendas_ate_ontem_escrita.sql (rascunho da fila de 28/12/2026, a venda do mês até ontem): as notas de saída que estão na
-- escrita fiscal de UM código do Domínio (bethadba.efsaidas), com a data de saída entre dois dias, uma linha por chave:
-- o valor contábil de todos os segmentos e o dos segmentos com o acumulador que incide sobre o faturamento (IFAT_ACU, a
-- vigência mais recente até o último dia, como no ponte/consultas/faturamento.sql). Fora a cancelada, a denegada e a
-- inutilizada (situacao 2 a 5). E, como a regra da conta do catálogo, o valor dos segmentos com o CFOP de venda (codi_nat,
-- o CFOP de 4 dígitos, como no ponte/consultas/saidas_cfop.sql: produção, revenda e combustível, os mesmos do
-- notas_fora.py). Os três parâmetros são o código da empresa, o primeiro e o último dia. Serve pra dar o valor da nota do
-- catálogo que já não tem o XML (o catálogo apaga uns dois meses depois): a chave e o valor não saem do PC.
WITH p AS (SELECT CAST(? AS INTEGER) AS emp, CAST(? AS DATE) AS ini, CAST(? AS DATE) AS fim),
v AS (
    SELECT a.CODI_EMP, a.CODI_ACU, a.IFAT_ACU
      FROM bethadba.EFACUMULADOR_VIGENCIA a, p
     WHERE a.CODI_EMP = p.emp
       AND a.VIGENCIA_ACU = (SELECT MAX(b.VIGENCIA_ACU) FROM bethadba.EFACUMULADOR_VIGENCIA b
                              WHERE b.CODI_EMP = a.CODI_EMP AND b.CODI_ACU = a.CODI_ACU AND b.VIGENCIA_ACU <= p.fim)
)
SELECT TRIM(s.chave_nfe_sai) AS chave,
       MIN(s.dsai_sai) AS saida,
       SUM(COALESCE(s.vcon_sai, 0)) AS valor,
       SUM(CASE WHEN v.IFAT_ACU = 'S' THEN COALESCE(s.vcon_sai, 0) ELSE 0 END) AS faturamento,
       SUM(CASE WHEN MOD(s.codi_nat, 1000) IN (101, 103, 105, 107, 109, 111, 113, 116, 118, 122, 401, 402, 102, 104, 106,
                                               108, 110, 112, 114, 115, 117, 119, 120, 123, 403, 404, 405, 651, 652, 653,
                                               654, 655, 656)
                THEN COALESCE(s.vcon_sai, 0) ELSE 0 END) AS venda
  FROM bethadba.efsaidas s
  JOIN p ON s.codi_emp = p.emp
  LEFT JOIN v ON v.CODI_EMP = s.codi_emp AND v.CODI_ACU = s.codi_acu
 WHERE s.dsai_sai BETWEEN p.ini AND p.fim
   AND COALESCE(s.situacao_sai, 0) NOT IN (2, 3, 4, 5)
   AND COALESCE(s.cancelada_sai, 'N') <> 'S'
   AND LENGTH(TRIM(s.chave_nfe_sai)) = 44
 GROUP BY TRIM(s.chave_nfe_sai)
