# Fila do Claude Code — 23/12/2026 · as notas de venda que estão no catálogo e não foram lançadas · branch `fila-23-12-notas-fora`

> **Para o Code do PC do escritório.** Vem **depois** da fila do PIS/Cofins (`FILA-CODE-2026-12-23-PIS-COFINS.md`). Pode
> começar assim que ela terminar (as horas a evitar, nas regras). Faça os itens **inteiros, sem parar pra perguntar**:
> nenhum precisa do Samuel na frente do PC. Na dúvida, a opção que **muda menos**, anotada no registro. Ao terminar: o
> **Registro de progresso** preenchido (no fim), commit e `git push origin fila-23-12-notas-fora`. **Nunca** push em
> `main` nem merge pra ela.
> **Esta fila só lê o Domínio**: não muda a ponte, não grava nada no Domínio nem no sistema e não importa nada.

## O que é
A fila da numeração (`FILA-CODE-2026-12-23-NUMERACAO.md`, muito boa) achou 96 números que faltam em 10 e 11/2026 e estão no
catálogo da Domínio Atendimento **com o XML**: a nota de venda existe, o XML já está no PC e ela não foi lançada. O furo só
enxerga o que falta **no meio** da sequência. Esta compara o catálogo com a escrita **nota a nota, pela chave**: pega também
o que falta depois do último número e a série inteira que não entrou. Se a nota é venda, falta receita na apuração do mês.

## Regras
- As da fila da numeração: nenhuma empresa com nome, código ou CNPJ no repositório, no registro, no commit ou na conversa;
  nada de número de nota, chave, produto ou valor em reais fora do PC. A empresa é a **posição** na mesma lista (as 68, na
  ordem do código). No registro, só contagens, percentuais (uma casa) e meses.
- Tudo o que é das empresas fica **só em `C:\ponte-dominio\fiscal\numeracao\`**.
- Não abra o `C:\ponte-dominio\config.ini` nem os `.pfx`.
- Não rode nada entre 6h50 e 7h20, nem entre 8h20 e 9h00 (as tarefas da ponte).
- Código: só `ponte/rascunhos/notas_fora.py`, as consultas `ponte/rascunhos/notas_fora_*.sql` e este documento. Reaproveite o
  `numeracao.py` (a lista, a chave, o catálogo, o `lancadas_em_outro_codigo`) e, pra ler o XML, o `ponte/nfe.py` e a consulta
  `ponte/consultas/notas_xml.sql`, sem mexer neles.
- Commits em pt-BR.

## 1. Quais são
De cada empresa, das NF-e (55) e NFC-e (65) **emitidas por ela** (o CNPJ da chave) em 10 e 11/2026 que estão no catálogo como
saída (o TIPO 2):
1. tire a que tem o cancelamento (o TIPO 3 ou a marca de cancelada) e a que já está lançada, pela chave, na `efsaidas` ou na
   `efentradas`, em **qualquer código** do Domínio com o mesmo documento ou a mesma raiz;
2. da que sobra com o XML, leia no PC: autorizada (o protocolo 100 ou 150), a finalidade, a natureza da operação e o CFOP dos
   itens, e separe **venda** (o CFOP que o `ponte/consultas/saidas_cfop.sql` conta como venda de produção, revenda ou
   combustível) de **outra saída** (remessa, transferência, devolução, bonificação, conserto…);
3. a que sobra sem o XML: só conte.
De 01 a 22/12/2026, a mesma conta **à parte**: dezembro ainda está sendo lançado, e serve só pra saber o que já está no catálogo.

## 2. Quanto pesa
De cada empresa e mês de 10 e 11/2026: a soma das **vendas** fora da escrita ÷ a receita de mercadorias do mês (o
`ponte/consultas/faturamento.sql`), em %. O mês da empresa lançado em resumo (o item 2.4 da numeração) fica de fora, dito.

## 3. No PC, em `C:\ponte-dominio\fiscal\numeracao\`
- `fora-da-escrita.html`: uma linha por empresa e mês, da que pesa mais pra que pesa menos: o nome, o mês, quantas vendas e a
  soma, quantas são outra saída, e o que fazer (**importar os XML do catálogo pra escrita e conferir a apuração do mês**; no
  Simples, o PGDAS do mês já foi transmitido). Em cima, em palavras simples, o que é a lista.
- `<código da empresa>-fora-da-escrita.csv`: o modelo, a série, o número, a chave (as três como texto, `="…"`), a emissão, o
  valor, a natureza da operação, o CFOP e se é venda ou outra saída.

## 4. O que vai pro registro
1. O total de 10 e 11/2026: quantas notas estão no catálogo e fora da escrita, quantas são venda, quantas outra saída, quantas
   não autorizadas e quantas sem o XML; e, à parte, as de dezembro.
2. Uma tabela só das empresas com **venda** fora da escrita: a posição, o mês, quantas e o % da receita de mercadorias do mês.
3. Quantas das 96 da fila da numeração são venda.
4. O porquê, se der pra ver (a importação parou num dia, só um modelo, só uma série).
5. O tempo da leitura e qualquer coisa que mude a conta.

## 5. Antes e depois
```
git fetch origin --prune
git checkout -b fila-23-12-notas-fora origin/main
py -3 tests/ponte.test.py
```
O teste tem de terminar em "Tudo certo.". No fim, `py -3 tests/ponte.test.py` de novo, o registro, o commit e o push.

## Registro de progresso

| Data | Item | O que aconteceu |
|---|---|---|
| 23/12/2026 | Antes | A fila do PIS e da Cofins terminou antes (o ramo `fila-23-12-pis-cofins`). `git checkout -b fila-23-12-notas-fora origin/main` e `py -3 tests/ponte.test.py`: "Tudo certo.". |
| 23/12/2026 | Código | O `ponte/rascunhos/notas_fora.py` e as consultas `notas_fora_escrita.sql` (as chaves da `efsaidas` e da `efentradas` de um código, mês a mês pela emissão) e `notas_fora_xml.sql` (o XML do catálogo pela chave, compactado como no `saidas_cfop_xml.sql`). Reaproveita do `numeracao.py` a lista das 68 empresas (a mesma ordem), a chave, o catálogo (`numeracao_catalogo.sql`), o faturamento e o mês em resumo, e o `ponte/nfe.py` pra ler o XML, sem mexer neles. O `ponte/consultas/notas_xml.sql` que a fila cita é o das notas de compra (parte da `efentradas`) e não acha a nota de venda que não foi lançada; por isso a consulta própria. "Já lançada" é a chave em qualquer código com o mesmo documento ou a mesma raiz do CNPJ: as 68 empresas viraram 76 códigos. Venda é a nota autorizada (o protocolo 100 ou 150), de saída e com algum item de CFOP de venda do `saidas_cfop.sql` (produção, revenda ou combustível); o valor é o da nota, na parte desses itens. O XML tem de ser o da chave do catálogo (o `Id`), senão conta como ilegível. |
| 23/12/2026 | Leitura | A primeira leitura caiu às 5h59, depois de 46 minutos: o servidor encerrou a conexão (`-308`, `Connection was terminated`). Nada ficou guardado. O script passou a ler a escrita mês a mês (antes, uma consulta só por código, de 09/2026 em diante), a guardar o que leu a cada código (`notas-fora-parcial.pickle`, apagado no fim) e a abrir a conexão de novo e repetir a consulta quando ela cai. A segunda leitura, das 9h01 às 10h34, não caiu. |
| 23/12/2026 | 1 e 4.1 | Em 10 e 11/2026, **97 notas** emitidas pelas empresas estão no catálogo como saída e fora da escrita, conferido pela chave em todos os códigos de mesmo documento ou raiz. **Todas são venda**, todas têm o XML, e todas são NFC-e (modelo 65): 5 de 10/2026 e 92 de 11/2026. Nenhuma é outra saída, nenhuma é não autorizada (nem rejeitada, nem cancelada pelo protocolo, nem sem o protocolo), nenhum XML é ilegível ou de outra nota, e nenhuma está sem o XML. Nenhuma é de mês lançado em resumo. Saíram da conta, de 09 a 12/2026: 87.198 notas do catálogo já lançadas pela chave e 462 canceladas no catálogo (o TIPO 3 ou a marca de cancelada). |
| 23/12/2026 | 1 (dezembro) | De 01 a 22/12/2026, à parte: **23.477 notas** no catálogo e fora da escrita, de 45 empresas: 21.059 NFC-e e 2.418 NF-e. São 23.088 vendas e 389 outras saídas, nenhuma não autorizada e nenhuma sem o XML. Dezembro ainda está sendo lançado, e o mês em resumo de dezembro não foi medido (a numeração vai até 11/2026). |
| 23/12/2026 | 2 e 4.2 | As empresas com venda fora da escrita, pela posição na lista da numeração. As vendas fora da escrita ÷ a receita de mercadorias do mês (o `faturamento.sql`): |
| | | 7 · 10/2026 · 2 notas · menos de 0,05% |
| | | 7 · 11/2026 · 91 notas · 2,9% |
| | | 12 · 10/2026 · 2 notas · 1,6% |
| | | 29 · 10/2026 · 1 nota · 0,1% |
| | | 48 · 11/2026 · 1 nota · 0,9% |
| 23/12/2026 | 4.3 | **As 96 da fila da numeração são todas venda**, contadas pelo mesmo filtro do item 4 de lá. Nenhuma foi lançada depois da leitura da numeração, nenhuma foi cancelada no catálogo e nenhum XML foi apagado do catálogo depois. A 97ª é a nota da posição 48: uma NFC-e de uma série que não tem nenhuma nota na escrita, e o furo da numeração não a via. |
| 23/12/2026 | 4.4 | O porquê, nos 5 meses de empresa com venda fora: **é sempre um modelo só, a NFC-e**, e nunca "a importação parou num dia". Nenhuma das 5 tem todas as notas depois da última da série na escrita. Na posição 7, a de mais peso, as 91 de 11/2026 são de 3 séries, espalhadas por 4 a 9 dias do mês cada uma (do dia 3 ao dia 30), entre os números que a escrita tem: na escrita, as mesmas séries têm de 329 a 1.497 notas no mês. É a NFC-e que ficou de fora, uma aqui e outra ali, na importação do mês. Nas posições 12 e 29, de 1 a 2 notas no meio da série. Na 48, a série inteira (1 nota) não entrou. O que fazer, no `fora-da-escrita.html`: importar os XML do catálogo pra escrita e conferir a apuração do mês; no Simples, o PGDAS do mês já foi transmitido. |
| 23/12/2026 | 3 | No PC, em `C:\ponte-dominio\fiscal\numeracao\`: o `fora-da-escrita.html` (uma linha por empresa e mês, da que pesa mais pra que pesa menos, com o mês sem receita de mercadorias primeiro, e dezembro no fim) e o `<código>-fora-da-escrita.csv` de 45 empresas (as de dezembro também), com o modelo, a série, o número e a chave como texto (`="…"`), a emissão, o valor, a natureza da operação, o CFOP e se é venda ou outra saída. Atenção: o `numeracao.py`, rodado de novo, apaga os CSV da pasta, estes também. |
| 23/12/2026 | 4.5 | A leitura boa levou 93 minutos: a escrita 6 minutos, o catálogo 9 e o XML 76 (quase todos os 23 mil de dezembro). A conta sem o Domínio leva uns 10 segundos. O que muda a conta: (1) o mês em resumo é o da numeração, por modelo, e nenhuma das 97 caiu nele; (2) a nota conta pelo mês da emissão do catálogo; (3) a nota lançada em outro código fora da mesma raiz (outro CNPJ) não é vista como lançada, mas o catálogo só traz a nota com o CNPJ da empresa na chave; (4) com os 76 códigos, a conta é a de hoje, e a nota lançada depois das 9h01 ainda aparece. |
| 23/12/2026 | Revisão | Uma revisão independente do código, com a verificação de cada achado por outro agente, que tentou refutar. Ela achou 6 problemas, todos reais e todos corrigidos: o mês sem receita ia pro fim da lista; a conta do porquê olhava a escrita até dezembro; as vendas do mês em resumo entravam no total sem ser ditas; o CNPJ cuja raiz começa por 000 não juntava a matriz com a filial; o motivo das 96 que não tiveram o XML lido; e o XML de outra nota ligado à chave. A segunda revisão, só das correções, não rodou: o limite de uso dos agentes acabou, e volta em 24/12. As correções foram conferidas com os cenários da primeira revisão, que passam. Os números acima são da versão final. |
