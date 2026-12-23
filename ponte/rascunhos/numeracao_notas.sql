-- numeracao_notas.sql (rascunho da fila de 23/12/2026, a numeração das notas de venda): as NF-e (modelo 55) e as NFC-e
-- (modelo 65) que UM código do Domínio emitiu num mês, pela data de emissão (ddoc_sai; sem ela, a de saída), uma linha
-- por segmento da nota. Os três parâmetros são o código da empresa, o primeiro e o último dia do mês.
-- Tabelas: bethadba.efsaidas (as saídas: a série, seri_sai, e o número, nume_sai; o atex_sai é o número final de um
-- lançamento por faixa; a situação, situacao_sai, 2 = cancelada, 4 = denegada, 5 = inutilizada; EMITENTE P = própria)
-- e bethadba.efentradas (a NF-e de entrada que a própria empresa emite, emitente_ent P: a devolução, a compra do
-- produtor), com bethadba.efespecies (o modelo) e bethadba.geempre (o documento da empresa, cgce_emp). O modelo vem da
-- espécie ou, sem ela, da chave (posições 21 e 22). Toda situação entra: a cancelada, a denegada e a inutilizada contam
-- como número presente. A nota marcada como de terceiro fica de fora, salvo quando a chave tem o CNPJ da própria
-- empresa (a marca não é confiável); a numeração de outro emitente o PC tira pela chave. A chave só serve pra conferir no
-- PC o emitente, o modelo, a série e o número: não sai dele. O valor contábil é o do segmento; valor_faturamento, só o do
-- segmento com acumulador de faturamento (bethadba.EFACUMULADOR_VIGENCIA, IFAT_ACU, a vigência mais recente até o
-- último dia do mês, como o faturamento.sql): é ele que entra na receita_mercadorias, e a remessa e a transferência
-- ficam com zero.
WITH p AS (SELECT CAST(? AS INTEGER) AS emp, CAST(? AS DATE) AS ini, CAST(? AS DATE) AS fim),
g AS (
    SELECT RIGHT(STRING('00000000000000', TRIM(x.cgce_emp)), 14) AS doc
      FROM bethadba.geempre x, p
     WHERE x.codi_emp = p.emp
),
v AS (
    SELECT a.CODI_EMP, a.CODI_ACU, a.IFAT_ACU
      FROM bethadba.EFACUMULADOR_VIGENCIA a, p
     WHERE a.CODI_EMP = p.emp
       AND a.VIGENCIA_ACU = (SELECT MAX(b.VIGENCIA_ACU) FROM bethadba.EFACUMULADOR_VIGENCIA b
                              WHERE b.CODI_EMP = a.CODI_EMP AND b.CODI_ACU = a.CODI_ACU AND b.VIGENCIA_ACU <= p.fim)
)
SELECT 'S' AS livro,
       TRIM(e.codigo_modelo) AS modelo,
       TRIM(s.seri_sai) AS serie,
       s.nume_sai AS numero,
       s.atex_sai AS numero_final,
       NULLIF(TRIM(s.chave_nfe_sai), '') AS chave,
       COALESCE(s.ddoc_sai, s.dsai_sai) AS emissao,
       COALESCE(s.situacao_sai, 0) AS situacao,
       COALESCE(s.cancelada_sai, 'N') AS cancelada,
       COALESCE(s.EMITENTE, 'P') AS emitente,
       COALESCE(s.vcon_sai, 0) AS valor,
       CASE WHEN v.IFAT_ACU = 'S' THEN COALESCE(s.vcon_sai, 0) ELSE 0 END AS valor_faturamento
  FROM bethadba.efsaidas s
  JOIN p ON s.codi_emp = p.emp
  CROSS JOIN g
  LEFT JOIN bethadba.efespecies e ON e.codi_esp = s.codi_esp
  LEFT JOIN v ON v.CODI_EMP = s.codi_emp AND v.CODI_ACU = s.codi_acu
 WHERE COALESCE(s.ddoc_sai, s.dsai_sai) BETWEEN p.ini AND p.fim
   AND (TRIM(e.codigo_modelo) IN ('55', '65') OR SUBSTRING(TRIM(s.chave_nfe_sai), 21, 2) IN ('55', '65'))
   AND (COALESCE(s.EMITENTE, 'P') <> 'T' OR SUBSTRING(TRIM(s.chave_nfe_sai), 7, 14) = g.doc)
UNION ALL
SELECT 'E',
       TRIM(e.codigo_modelo),
       TRIM(n.seri_ent),
       n.nume_ent,
       NULL,
       NULLIF(TRIM(n.chave_nfe_ent), ''),
       COALESCE(n.ddoc_ent, n.dent_ent),
       COALESCE(n.situacao_ent, 0),
       'N',
       COALESCE(n.emitente_ent, 'T'),
       COALESCE(n.vcon_ent, 0),
       0
  FROM bethadba.efentradas n
  JOIN p ON n.codi_emp = p.emp
  CROSS JOIN g
  LEFT JOIN bethadba.efespecies e ON e.codi_esp = n.codi_esp
 WHERE COALESCE(n.ddoc_ent, n.dent_ent) BETWEEN p.ini AND p.fim
   AND (TRIM(e.codigo_modelo) IN ('55', '65') OR SUBSTRING(TRIM(n.chave_nfe_ent), 21, 2) IN ('55', '65'))
   AND (COALESCE(n.emitente_ent, 'T') = 'P' OR SUBSTRING(TRIM(n.chave_nfe_ent), 7, 14) = g.doc)
