-- contabilidades_contas.sql (rascunho da fila de 07/12/2026, as contabilidades dos grupos 1 e 2; a ponte NÃO lê): as
-- analíticas do plano de contas da empresa (com ou sem lançamento), com a natureza e marcas tiradas da descrição só
-- dentro do filtro (LIKE, 0 ou 1): a descrição da conta nunca sai. O código da empresa entra no lugar do marcador do
-- corpo na hora de rodar, sem os comentários. A saída fica só no PC.
-- Tabelas: bethadba.ctlancto (o plano é a CODI_EMP_PLANO; sem lançamento, o da própria empresa), bethadba.ctcontas
-- ("Contas Contabeis - Cadastro": codi_cta, o reduzido; clas_cta, a classificação; tipo_cta, A analítica; a nome_cta só
-- nos filtros) e bethadba.ctnatureza_conta (a natureza pelo começo mais comprido da classificação, como no saldos.sql).
-- grupo: os 5 primeiros dígitos; usada: 1 quando a conta tem lançamento da empresa, em qualquer data.
WITH pl AS (SELECT COALESCE((SELECT FIRST l.CODI_EMP_PLANO FROM bethadba.ctlancto l WHERE l.codi_emp = {EMPRESA}
                             ORDER BY l.data_lan DESC), {EMPRESA}) AS plano),
us AS (
    SELECT DISTINCT l.cdeb_lan AS cta FROM bethadba.ctlancto l WHERE l.codi_emp = {EMPRESA} AND l.cdeb_lan <> 0
    UNION
    SELECT DISTINCT l.ccre_lan FROM bethadba.ctlancto l WHERE l.codi_emp = {EMPRESA} AND l.ccre_lan <> 0
)
SELECT c.codi_emp AS plano, c.codi_cta AS reduzido, TRIM(c.clas_cta) AS classificacao, LEFT(TRIM(c.clas_cta), 5) AS grupo,
       (SELECT FIRST n.natureza FROM bethadba.ctnatureza_conta n
         WHERE n.codi_emp = c.codi_emp AND TRIM(c.clas_cta) LIKE TRIM(n.clas_cta) || '%'
         ORDER BY LENGTH(TRIM(n.clas_cta)) DESC) AS natureza,
       CASE WHEN LEFT(LTRIM(c.nome_cta), 5) LIKE '(%-%'
              OR EXISTS (SELECT 1 FROM bethadba.ctcontas s
                          WHERE s.codi_emp = c.codi_emp AND s.tipo_cta = 'S'
                            AND TRIM(c.clas_cta) LIKE TRIM(s.clas_cta) || '%'
                            AND LEFT(LTRIM(s.nome_cta), 5) LIKE '(%-%')
            THEN 1 ELSE 0 END AS retificadora,
       CASE WHEN LEFT(TRIM(c.clas_cta), 5) = '51401'
              OR UPPER(c.nome_cta) LIKE '%TRANSIT_RI%' OR UPPER(c.nome_cta) LIKE '%_ CLASSIFICAR%'
              OR UPPER(c.nome_cta) LIKE '%_ IDENTIFICAR%' OR UPPER(c.nome_cta) LIKE '%N_O IDENTIFICAD%'
            THEN 1 ELSE 0 END AS transitoria,
       CASE WHEN c.codi_cta IN (SELECT us.cta FROM us) THEN 1 ELSE 0 END AS usada,
       CASE WHEN UPPER(c.nome_cta) LIKE '%HONOR_RIO%' THEN 1 ELSE 0 END AS tem_honorario,
       CASE WHEN UPPER(c.nome_cta) LIKE '%PR_-LABORE%' OR UPPER(c.nome_cta) LIKE '%PRO LABORE%'
              OR UPPER(c.nome_cta) LIKE '%PR_ LABORE%' THEN 1 ELSE 0 END AS tem_prolabore,
       CASE WHEN UPPER(c.nome_cta) LIKE '%SIMPLES%' OR UPPER(c.nome_cta) LIKE '%DAS%' THEN 1 ELSE 0 END AS tem_simples,
       CASE WHEN UPPER(c.nome_cta) LIKE '%INSS%' OR UPPER(c.nome_cta) LIKE '%PREVID%' THEN 1 ELSE 0 END AS tem_inss,
       CASE WHEN UPPER(c.nome_cta) LIKE '%FGTS%' THEN 1 ELSE 0 END AS tem_fgts,
       CASE WHEN UPPER(c.nome_cta) LIKE '%IRPJ%' OR UPPER(c.nome_cta) LIKE '%IMPOSTO DE RENDA%' THEN 1 ELSE 0 END AS tem_irpj,
       CASE WHEN UPPER(c.nome_cta) LIKE '%CSLL%' OR UPPER(c.nome_cta) LIKE '%CONTRIBUI__O SOCIAL%' THEN 1 ELSE 0 END AS tem_csll,
       CASE WHEN UPPER(c.nome_cta) LIKE '%PIS%' THEN 1 ELSE 0 END AS tem_pispasep,
       CASE WHEN UPPER(c.nome_cta) LIKE '%COFINS%' THEN 1 ELSE 0 END AS tem_cofins,
       CASE WHEN UPPER(c.nome_cta) LIKE '%IRRF%' OR UPPER(c.nome_cta) LIKE '%RETIDO%' THEN 1 ELSE 0 END AS tem_retido,
       CASE WHEN UPPER(c.nome_cta) LIKE '%PARCEL%' THEN 1 ELSE 0 END AS tem_parcelamento,
       CASE WHEN UPPER(c.nome_cta) LIKE '%JURO%' OR UPPER(c.nome_cta) LIKE '%MULTA%' THEN 1 ELSE 0 END AS tem_juros,
       CASE WHEN UPPER(c.nome_cta) LIKE '%TARIFA%' OR UPPER(c.nome_cta) LIKE '%BANC%' THEN 1 ELSE 0 END AS tem_tarifa,
       CASE WHEN UPPER(c.nome_cta) LIKE '%LUCRO%' AND UPPER(c.nome_cta) LIKE '%DISTRIBU_DO%' THEN 1 ELSE 0 END AS tem_distribuidos,
       CASE WHEN UPPER(c.nome_cta) LIKE '%A DISTRIBUIR%' THEN 1 ELSE 0 END AS tem_a_distribuir,
       CASE WHEN UPPER(c.nome_cta) LIKE '%RETIRAD%' THEN 1 ELSE 0 END AS tem_retirada,
       CASE WHEN UPPER(c.nome_cta) LIKE '%DIVERS%' THEN 1 ELSE 0 END AS tem_diversas,
       CASE WHEN UPPER(c.nome_cta) LIKE '%PAGAR%' OR UPPER(c.nome_cta) LIKE '%RECOLHER%' THEN 1 ELSE 0 END AS tem_a_pagar,
       CASE WHEN UPPER(c.nome_cta) LIKE '%CUSTO%' OR UPPER(c.nome_cta) LIKE '%CMV%' THEN 1 ELSE 0 END AS tem_custo
  FROM pl JOIN bethadba.ctcontas c ON c.codi_emp = pl.plano
 WHERE c.tipo_cta = 'A'
 ORDER BY TRIM(c.clas_cta)
