# Filas escritas e paradas

O plantão do pedreiro (o Claude Code do PC do escritório) só pega as filas em `docs/FILA-CODE-AAAA-MM-DD*.md`: as desta
pasta ele não lê.

Aqui ficam as filas prontas de obras que estão **em pausa até o Samuel chamar** (desde 16/11/2026, os dois focos dele
até o fim do ano: a contabilidade em dia e a prova do CRC). Quando ele chamar, a fila volta pra `docs/`, com a data do
dia no nome e no título, e o plantão pega na hora seguinte.

- `FILA-CODE-2026-11-24-DP.md` — os prazos do DP no Domínio: as férias que vencem, a experiência que termina, o
  afastamento que passa de 15 dias e o eSocial recusado (as leituras do DP que ele aprovou em 16/11, com o DP na
  frente).
- `FILA-CODE-2026-11-24-FISCAL.md` — o imposto apurado de cada mês, as retenções e as guias que o Domínio gera (as
  leituras do fiscal, aprovadas em 16/11, depois das do DP).
- `FILA-CODE-2026-11-24-SEDIF.md` — a Conferência SEDIF/DeSTDA sem o ZIP: o ICMS de cada item das notas de entrada de
  fora do RS, na Domínio e no XML (o passo 1 que ele escolheu em 27/10).

- `FILA-CODE-2026-12-09-NFSE-XML.md` — a ponte 0.10.0 das NFS-e: as prestadas e os XML no Drive da empresa. Espera o
  "vai" do Samuel pra função do banco que grava as prestadas (`nf_gravar_nfse_prestadas`): instalada antes dela, a
  ponte mandaria as prestadas pra um sistema que ainda não sabe gravá-las, e a leitura das NFS-e não andaria. Com a
  função no banco, a fila volta pra `docs/` (o Claude da sessão do Samuel faz).

As três de 24/11 só leem e escrevem rascunhos que a ponte não lê: nada muda no sistema nem no banco. Cada uma diz, no
começo, qual vem antes dela.
