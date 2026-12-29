-- vendas_ate_ontem.sql (rascunho da fila de 28/12/2026): a venda de cada empresa pelo catálogo da Domínio Atendimento
-- (bethadba.EFATENDIMENTO_NFE_CATALOGO), sem esperar a importação das notas pra escrita — uma linha por código do
-- Domínio, dia de emissão e modelo (55 NF-e, 65 NFC-e), com quantas notas de venda e a soma, entre dois dias (os dois
-- parâmetros: o primeiro e o último dia; ela rodaria todo dia, na tarefa das 7h, até ontem). O escritório inteiro.
-- Entra a nota de saída (TIPO 2) que a própria empresa emitiu (o CNPJ ou o CPF de bethadba.geempre na chave, as posições
-- 7 a 20), NF-e ou NFC-e, sem o cancelamento (NOTA_CANCELADA, ou uma linha TIPO 3 com a mesma chave emitida na janela
-- ou até 7 dias depois: procurar o TIPO 3 no catálogo inteiro, pela chave, levava 77 s numa semana; assim, 6 s), autorizada (o
-- cStat 100 ou 150 do protocolo) e de venda: a NFC-e sempre; a NF-e com tpNF 1, finNFe 1 e o primeiro CFOP de venda
-- (produção, revenda e combustível, os mesmos do notas_fora.py; em dezembro, a regra separa como o XML inteiro em 2.414
-- das 2.415 NF-e autorizadas e não canceladas). O valor é o <vNF>, o total da nota. Nada disso o catálogo tem em coluna: sai do XML guardado
-- (bethadba.EFATENDIMENTO_NFE_XML_V2, o nfeProc em texto), só o pedaço depois de cada marca (o LOCATE e o SUBSTRING),
-- sem trazer o XML. A nota sem o XML (o catálogo apaga uns dois meses depois) não tem valor nem dá pra saber se é venda:
-- vai contada à parte, em sem_xml.
WITH p AS (SELECT CAST(? AS DATE) AS ini, CAST(? AS DATE) AS fim),
k AS (
    SELECT DISTINCT k.CODI_EMP, TRIM(k.CHAVE) AS chave
      FROM bethadba.EFATENDIMENTO_NFE_CATALOGO k
      JOIN p ON k.EMISSAO BETWEEN p.ini AND DATEADD(day, 7, p.fim)
     WHERE k.TIPO = 3
),
e AS (
    SELECT e.codi_emp, RIGHT('00000000000000' || TRIM(e.cgce_emp), 14) AS doc
      FROM bethadba.geempre e
     WHERE e.tins_emp IN (1, 2)
),
c AS (
    SELECT c.CODI_EMP, TRIM(c.CHAVE) AS chave, c.I_CATALOGO, c.EMISSAO, c.XML_EXCLUIDO,
           SUBSTRING(TRIM(c.CHAVE), 21, 2) AS modelo
      FROM bethadba.EFATENDIMENTO_NFE_CATALOGO c
      JOIN p ON c.EMISSAO BETWEEN p.ini AND p.fim
      JOIN e ON e.codi_emp = c.CODI_EMP AND SUBSTRING(TRIM(c.CHAVE), 7, 14) = e.doc
     WHERE c.TIPO = 2
       AND c.NOTA_CANCELADA = 0
       AND LENGTH(TRIM(c.CHAVE)) = 44
       AND SUBSTRING(TRIM(c.CHAVE), 21, 2) IN ('55', '65')
),
x AS (
    SELECT c.CODI_EMP, c.EMISSAO, c.modelo,
           CASE WHEN x.I_CATALOGO IS NULL OR c.XML_EXCLUIDO <> 0 THEN 0 ELSE 1 END AS tem,
           CAST(SUBSTRING(x.CONTEUDO_XML, LOCATE(x.CONTEUDO_XML, '<vNF>') + 5, 20) AS VARCHAR(20)) AS pv,
           LOCATE(x.CONTEUDO_XML, '<vNF>') AS av,
           CAST(SUBSTRING(x.CONTEUDO_XML, LOCATE(x.CONTEUDO_XML, '<tpNF>') + 6, 2) AS VARCHAR(2)) AS tp,
           CAST(SUBSTRING(x.CONTEUDO_XML, LOCATE(x.CONTEUDO_XML, '<finNFe>') + 8, 2) AS VARCHAR(2)) AS fin,
           CAST(SUBSTRING(x.CONTEUDO_XML, LOCATE(x.CONTEUDO_XML, '<CFOP>') + 7, 4) AS VARCHAR(4)) AS cf,
           CAST(SUBSTRING(x.CONTEUDO_XML, LOCATE(x.CONTEUDO_XML, '<cStat>') + 7, 4) AS VARCHAR(4)) AS st
      FROM c
      LEFT JOIN bethadba.EFATENDIMENTO_NFE_XML_V2 x ON x.I_CATALOGO = c.I_CATALOGO
      LEFT JOIN k ON k.CODI_EMP = c.CODI_EMP AND k.chave = c.chave
     WHERE k.chave IS NULL
),
y AS (
    SELECT CODI_EMP, EMISSAO, modelo, tem,
           CASE WHEN tem = 1 AND av > 0 AND st IN ('100<', '150<')
                 AND (modelo = '65'
                      OR (tp = '1<' AND fin = '1<'
                          AND cf IN ('101<', '103<', '105<', '107<', '109<', '111<', '113<', '116<', '118<', '122<',
                                     '401<', '402<', '102<', '104<', '106<', '108<', '110<', '112<', '114<', '115<',
                                     '117<', '119<', '120<', '123<', '403<', '404<', '405<', '651<', '652<', '653<',
                                     '654<', '655<', '656<')))
                THEN 1 ELSE 0 END AS venda,
           CASE WHEN tem = 1 AND av > 0 AND LOCATE(pv, '<') > 1
                THEN CAST(LEFT(pv, LOCATE(pv, '<') - 1) AS NUMERIC(15, 2)) ELSE 0 END AS valor
      FROM x
)
SELECT CODI_EMP AS codigo,
       EMISSAO AS dia,
       modelo AS modelo,
       SUM(venda) AS quantas,
       SUM(CASE WHEN venda = 1 THEN valor ELSE 0 END) AS soma,
       SUM(CASE WHEN tem = 0 THEN 1 ELSE 0 END) AS sem_xml
  FROM y
 GROUP BY CODI_EMP, EMISSAO, modelo
