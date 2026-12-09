# Filas escritas e paradas

O plantão do pedreiro (o Claude Code do PC do escritório) só pega as filas em `docs/FILA-CODE-AAAA-MM-DD*.md`: as desta
pasta ele não lê.

Aqui ficam as filas prontas de obras que estão **em pausa até o Samuel chamar** (desde 16/11/2026, pra ele focar na
contabilidade em dia). Quando ele chamar, a fila volta pra `docs/`, com a data do dia no nome e no título, o ramo novo e
o registro só com o cabeçalho da tabela (uma linha com o número do item já conta como preenchida, e o plantão pula a
fila), e o plantão pega na hora seguinte.

- `FILA-CODE-2026-11-24-FISCAL.md` — o imposto apurado de cada mês, as retenções e as guias que o Domínio gera (as
  leituras do fiscal, aprovadas em 16/11, depois das do DP).
- `FILA-CODE-2026-11-24-SEDIF.md` — a Conferência SEDIF/DeSTDA sem o ZIP: o ICMS de cada item das notas de entrada de
  fora do RS, na Domínio e no XML (o passo 1 que ele escolheu em 27/10). Boa parte já veio em 26/11, pela ponte 0.7.0 (as
  notas com o XML): antes de chamar, reescrever pras notas que ficam sem o XML.

Já chamada: a do DP (os prazos do DP no Domínio), em 09/12/2026, como `docs/FILA-CODE-2026-12-10-DP.md`.

As filas daqui só leem e escrevem rascunhos que a ponte não lê: nada muda no sistema nem no banco. Cada uma diz, no
começo, qual vem antes dela.
