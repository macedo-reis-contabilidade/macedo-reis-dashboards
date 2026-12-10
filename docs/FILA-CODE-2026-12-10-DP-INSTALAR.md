# Fila do Claude Code — 10/12/2026 · instalar a ponte 0.11.0 (a versão 6 do pacote: os prazos do DP) · branch `fila-10-12-dp-instalar`

> **Para o Code do PC do escritório.** **Leia este arquivo inteiro antes de começar.** Faça os itens **inteiros, sem
> parar pra perguntar**: nenhum item precisa do Samuel na frente do PC. Ao terminar: o **Registro de progresso** (fim
> deste arquivo) preenchido, commit e `git push origin fila-10-12-dp-instalar`. **Nunca** push em `main` nem merge pra ela.

## O que é
- Os quatro rascunhos da tua fila de 10/12 (`docs/FILA-CODE-2026-12-10-DP.md` e o `-DUVIDAS.md`) viraram a **versão 6
  do pacote** (ponte 0.11.0), na `main`. Em `ponte/consultas/`:
  - `dp_afastamentos.sql` e `dp_esocial.sql`: o SQL igual ao teu, só com o cabeçalho trocado;
  - `dp_ferias.sql`: **o aviso pelo limite de gozo** (a decisão do Samuel, o teu "Pra decidir" 1): o limite é o fim do
    concessivo menos os dias que faltam, mais 1 (a conta do `LIMITE_PARA_GOZO`); a programação só vale como marcada se
    o último dia de gozo cai até o fim do concessivo; o `ferias_proximo_fim` virou `ferias_proximo_limite`;
  - `dp_experiencia.sql`: o `experiencia_vencida` só com o fim nos 30 dias antes do dia (o teu "Pra decidir" 1), e a
    coluna nova `experiencia_proximo_fim` (o fim do período em vigor mais próximo, entre os dos 10 dias).
- As quatro rodam **uma vez por rodada** (a foto do dia, como as jornadas), com o dia da leitura. O pacote leva quatro
  listas novas (`dp_ferias`, `dp_experiencia`, `dp_afastamentos`, `dp_esocial`), uma linha por empresa, só contagens e
  datas.
- A função do sistema já lê a versão 6, o banco já tem a tabela e o vigia já tem as regras. Quem confere os números no
  sistema e os avisos é a sessão do Samuel.
- **As duas consultas que mudaram nunca rodaram no Domínio**: o item 2 roda as quatro, sem enviar, antes de instalar.
- Esta fila **não escreve código**: testa, confere as quatro consultas contra o Domínio sem enviar, instala e roda uma
  vez.

## Regras (as de sempre)
- **Dado de cliente não sai do PC — nem pra esta conversa.** No registro, só contagens do escritório inteiro e o
  tempo; nunca o valor, o nome, o CNPJ ou o código de uma empresa.
- **Dado de empregado não sai do Domínio.** O afastamento é dado de saúde: só quantos, nunca o tipo.
- **Não abra o `C:\ponte-dominio\config.ini`** (nem Read, `type`, `cat` ou `Get-Content`).
- **Repositório público**: nada de host, IP, porta, Engine, nome do banco, usuário, senha, nome de cliente, CNPJ, código
  de empresa ou valor.
- **Não mexa no código** (nem em `ponte/`, nem em `supabase/`, nem nos testes). Se um item falhar por causa do código,
  anote o erro (a mensagem, sem valores) e siga a regra do item: o conserto é do Claude da sessão do Samuel.
- **Não rode nada entre 6h50 e 7h20, nem entre 8h20 e 9h00**: são as tarefas do dia. A rodada do item 4 leva uns 20 a
  40 minutos (os totais e as etapas das notas, das datas de entrada, da SEDIF/DeSTDA e das NFS-e): comece-a só se der
  pra terminar fora dessas horas, senão pule o item 4 (a tarefa das 7h faz a mesma leitura) e registre.
- Commits em pt-BR.

## 1. O teste
```
git fetch origin --prune
git checkout main
git pull
git checkout -b fila-10-12-dp-instalar
py -3 tests/ponte.test.py
py -3 tests/ponte-pedidos.test.py
```
Os dois têm de terminar em "Tudo certo." (o da ponte com as linhas da versão 6 e das listas do DP). Se um não
terminar, **pare aqui**: registro e push.

## 2. As quatro consultas contra o Domínio, sem enviar
Da pasta do repositório (a `main` desta fila), num PowerShell (o script inteiro, do jeito que está: o `'@` do fim tem
de ficar no começo da linha). Ele usa a conexão que a ponte já usa (lida pelo código, sem abrir o arquivo), roda as
quatro consultas com o dia de hoje e mostra **só** o escritório inteiro: quantas empresas, as somas, quantas empresas
com a data e o tempo de cada uma.

```
@'
import datetime, time
from ponte import config
from ponte.fonte import CAMPOS_DP
from ponte.fonte_dominio import FonteDominio
PARTE = {'ferias_vencem_30': 'ferias_vencem_60', 'experiencia_prorrogavel': 'experiencia_10_dias'}
f = FonteDominio(config.carregar().valor('dominio', 'conexao'))
hoje = datetime.date.today()
try:
    for bloco, campos in CAMPOS_DP.items():
        t = time.time()
        try:
            linhas = getattr(f, bloco)(hoje)
        except Exception as e:
            print(bloco, '| ERRO', type(e).__name__, str(e)[:300])
            continue
        s = round(time.time() - t, 1)
        datas = [c for c in campos if isinstance(next((l.get(c) for l in linhas if l.get(c) is not None), 0), datetime.date)]
        somas = {c: int(sum((l.get(c) or 0) for l in linhas)) for c in campos if c not in datas}
        com_data = {c: sum(1 for l in linhas if l.get(c) is not None) for c in datas}
        estranhas = sum(1 for l in linhas for p, t2 in PARTE.items() if p in l and (l.get(p) or 0) > (l.get(t2) or 0))
        negativas = sum(1 for l in linhas for c in somas if (l.get(c) or 0) < 0)
        sem_campo = [c for c in campos if linhas and c not in linhas[0]]
        print(bloco, '| empresas', len(linhas), '|', s, 's |', somas, '| com a data', com_data,
              '| parte maior que o todo', estranhas, '| negativas', negativas, '| campos que faltam', sem_campo)
finally:
    f.fechar()
'@ | py -3 -
```

Anote as quatro linhas (são só contagens).
- **Uma linha com "ERRO"**: anote o bloco e a mensagem (sem valores) e **pare aqui** (sem instalar), registro e push.
- "parte maior que o todo", "negativas" ou "campos que faltam" diferentes de 0 ou vazio: anote e **siga** (a função do
  sistema deixa a empresa fora do contrato de fora sozinha).
- Pra comparar com o teu DUVIDAS (o dia era 09/12, e as férias agora vão pelo limite de gozo, que é mais cedo): o
  `ferias_vencidas` perto de 10, o `experiencia_10_dias` perto de 13, o `experiencia_vencida` perto de 6, o
  `esocial_recusados` perto de 11. Número bem diferente: anote e siga.

## 3. Instalar
Da pasta do repositório (como nas outras vezes: `powershell` como administrador, se ele pedir):
```
powershell -NoProfile -ExecutionPolicy Bypass -File ponte\instalar.ps1 -Hora 07:00
```
Anote a última linha que ele mostra. Confira que:
- `C:\ponte-dominio\app\ponte\__init__.py` tem `VERSAO = '0.11.0'` e `C:\ponte-dominio\app\ponte\consultas` tem o
  `dp_ferias.sql`, o `dp_experiencia.sql`, o `dp_afastamentos.sql` e o `dp_esocial.sql`;
- as tarefas seguem como antes: a "Ponte Domínio" todo dia às 07:00, a "Ponte Domínio (pedidos)" de 5 em 5 minutos e a
  "Ponte Receita" de segunda a sexta às 08:30. Não mexa no `nfse\estado.json` nem nos outros estados.

## 4. Rodar uma vez
(Só fora das horas das tarefas: as regras.)
1. `py -3 -m ponte rodar --meses 14` **da cópia instalada** (a da tarefa): `cd C:\ponte-dominio\app` antes. Anote o
   código de saída (`$LASTEXITCODE`), a hora do começo e a do fim e, do log do dia (`C:\ponte-dominio\logs\AAAA-MM-DD.log`),
   **só as linhas sem empresa**: a "lido: …" (deve ter "os prazos do DP de N empresa(s)"), a "o pacote vai com N MB" e a
   resposta da função ("rodada …: foi (HTTP 200)").
2. Se aparecer `[ERRO]`, um bloco no `faltou` ou o envio recusado (HTTP 4xx), anote a mensagem (sem dado de cliente)
   e siga pro item 5.

## 5. Fim
Commit só deste arquivo (o registro preenchido) e `git push origin fila-10-12-dp-instalar`.

## Registro de progresso
| Data | Item | O que aconteceu |
|---|---|---|
| 10/12/2026 | 1 | O ramo saiu da `main` (dbd5ddc), às 17h21. `tests/ponte.test.py` (com as linhas da versão 6 e das quatro listas do DP) e `tests/ponte-pedidos.test.py`: "Tudo certo." nos dois. |
| 10/12/2026 | 2 | As quatro consultas com o dia de hoje, sem enviar, sem nenhum ERRO; nenhuma parte maior que o todo, nenhuma negativa, nenhum campo que falta. **Férias:** 20 empresas, 5,8 s — vencem em 60 dias 10, em 30 dias 5, vencidas 10, marcadas em 60 dias 9; com o próximo limite, 17 empresas. **Experiência:** 15 empresas, 1,8 s — nos 10 dias 12 (7 ainda dão pra prorrogar), vencida 6, ativos 26; com o próximo fim, 8. **Afastamentos:** 7 empresas, 2,0 s — de 10 a 15 dias 0, de 16 a 45 dias 0, longos 2, outros 6. **eSocial:** 46 empresas, 3,1 s — recusados 0, pendentes 0, aceitos no mês 1.019; com o último aceito, 46. |
| 10/12/2026 | 2 | **O `esocial_recusados` deu 0, e não perto de 11.** A consulta é a mesma (o SQL igual ao do rascunho) e, rodada hoje com o dia 09/12, também dá 0: foi o dado que mudou no Domínio. Não há mais nenhum evento não validado e concluído desde 01/11. Parece que o DP reenviou e a Domínio troca a própria linha quando o evento é aceito, em vez de criar outra. Os outros números ficam perto do DUVIDAS. |
| 10/12/2026 | 3 | Instalada às 17h23. A última linha do instalador: "py -3 -m ponte rodar --sem-enviar" (o lembrete de antes da primeira rodada); antes dela, as tarefas "Ponte Domínio" (todo dia às 07:00) e "Ponte Domínio (pedidos)" (de 5 em 5 minutos) registradas. `VERSAO = '0.11.0'`, as quatro `dp_*.sql` na pasta das consultas, os 72 arquivos da cópia iguais aos da `main`, a "Ponte Receita" de segunda a sexta às 08:30 e os estados das notas, da SEDIF e das NFS-e intactos. |
| 10/12/2026 | 4 | `rodar --meses 14` da cópia instalada: das 17h23 às 18h41, **código 0**, nenhum [ERRO]. "lido: 474 empresa(s) (119 ativa(s)), 6636 linha(s) mensal(is) de 2025-11 a 2026-12; … as jornadas de 48 empresa(s) …; **os prazos do DP de 48 empresa(s)**"; "o pacote vai com 2.7 MB"; "rodada 1fc8bb02: foi (HTTP 200)", às 17h40. Passou dos 40 minutos por causa dos XML das NFS-e: 1.305 foram pro Drive, das 17h50 às 18h41. A ponte não mostra o `prazos_dp_erro` da resposta: conferir no sistema se os quatro blocos foram gravados. |
| 10/12/2026 | 4 | **A olhar (não é desta fila, e não mexi): 25 XML de NFS-e se perderam no envio.** Às 18h29, um pedido voltou "HTTP 409 — error code: 1001", e a ponte disse "recusou 25 XML — saíram do PC". A função `ponte` não responde 409 em lugar nenhum: esse texto é do Cloudflare, na frente dela, numa falha passageira. O `ponte/nfse_drive.py` (linha 244) trata todo 4xx, fora o 401 e o 403, como recusa definitiva e apaga o XML. As 25 notas são de uma empresa só e estão no sistema, mas podem ficar sem o XML no Drive. Sugestão: só apagar quando a resposta for a da função (o JSON com `erro`, ou o 400 e o 422); e ler essa empresa de novo desde o NSU 0, pra arquivar os 25. O log de hoje diz qual é. |
