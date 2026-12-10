-- contabilidades_extrato_cab.sql (rascunho da fila de 10/12/2026, as contabilidades do grupo 3; a ponte NÃO lê): cada
-- importação de extrato bancário da empresa, de todo o tempo: a conta do banco, a competência, o saldo inicial e a
-- natureza dele (P positivo, N negativo), a origem do registro, e das linhas dela só a contagem, o primeiro e o último
-- dia e o movimento (as entradas menos as saídas). Pelo catálogo, o cabeçalho do extrato
-- (bethadba.CTEXTRATO_BANCARIO_LANCAMENTO) guarda a competência e o saldo inicial, mas não o período (o primeiro e o
-- último dia) nem o saldo final: o fim do extrato de cada conta é o último dia com linha. A descrição das linhas não é
-- lida. Tabelas: bethadba.CTEXTRATO_BANCARIO_LANCAMENTO e _ITEM (TIPO: D soma, C subtrai). O código da empresa entra no
-- lugar do marcador do corpo na hora de rodar, sem os comentários. A saída fica só no PC.
SELECT e.CODI_CTA AS conta, e.I_LANCAMENTO AS importacao, e.COMPETENCIA AS competencia,
       CAST(e.SALDO_INICIAL AS NUMERIC(15,2)) AS saldo_inicial, e.NATUREZA AS natureza, e.ORIGEM_REG AS origem_reg,
       COUNT(i.I_ITEM) AS linhas, MIN(i.DATA_ITEM) AS primeiro_dia, MAX(i.DATA_ITEM) AS ultimo_dia,
       CAST(SUM(CASE WHEN i.TIPO = 'D' THEN i.VALOR WHEN i.TIPO = 'C' THEN -i.VALOR ELSE 0 END) AS NUMERIC(15,2))
           AS movimento
  FROM bethadba.CTEXTRATO_BANCARIO_LANCAMENTO e
  LEFT JOIN bethadba.CTEXTRATO_BANCARIO_LANCAMENTO_ITEM i ON i.CODI_EMP = e.CODI_EMP AND i.I_LANCAMENTO = e.I_LANCAMENTO
 WHERE e.CODI_EMP = {EMPRESA}
 GROUP BY e.CODI_CTA, e.I_LANCAMENTO, e.COMPETENCIA, e.SALDO_INICIAL, e.NATUREZA, e.ORIGEM_REG
 ORDER BY e.CODI_CTA, e.COMPETENCIA, e.I_LANCAMENTO
