"""Ponte do Domínio — roda no PC do escritório, que fica ligado o tempo todo.

Todo dia, num horário marcado, lê a cópia do banco do Domínio (por ODBC, só leitura), soma por empresa e por mês e
manda só os totais pro sistema. Nome, CPF e salário de funcionário nunca saem deste PC: as consultas já devolvem
contado, e o que vier além dos campos do contrato é descartado antes de montar o pacote.

    py -3 -m ponte conferir
    py -3 -m ponte rodar [--falso] [--sem-enviar] [--saida arquivo.json] [--meses N]
    py -3 -m ponte dominio conexao | tabelas | sql      (a ligação com o banco do Domínio Web, 29/10/2026)
    py -3 -m ponte notas rodar [--sem-enviar] [--tudo] [--empresa CODIGO]   (as notas de compra das autorizadas)
    py -3 -m ponte entradas rodar [--sem-enviar]        (a data de entrada das notas de fora do RS da SEDIF/DeSTDA)
    py -3 -m ponte sedif rodar [--sem-enviar] [--tudo]  (as notas de entrada da SEDIF/DeSTDA, com os itens, do XML)
    py -3 -m ponte catalogo rodar [--sem-enviar]        (as notas de venda do catálogo que não estão na escrita, 28/12/2026)
    py -3 -m ponte dominio pedidos                      (o pedido de leitura fora da hora, de 5 em 5 minutos, 30/11/2026)
    py -3 -m ponte nfse rodar [--sem-enviar] [--tudo]   (as NFS-e tomadas e, desde 09/12/2026, as prestadas, do ADN)
    py -3 -m ponte nfse xml                             (os XML das NFS-e que esperam no PC, pro Drive, 09/12/2026)

Leia ponte/LEIA-ME.md.
"""
VERSAO = '0.13.1'
