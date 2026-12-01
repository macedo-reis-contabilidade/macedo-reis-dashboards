<#
.SYNOPSIS
  Instala (ou remove) a Ponte do Domínio neste PC.

.DESCRIPTION
  1. Copia esta pasta (ponte\) pra C:\ponte-dominio\app\ponte\. A tarefa roda essa cópia instalada — NUNCA a pasta
     do repositório, onde o Claude Code troca de branch. Pra atualizar a ponte, rode este script de novo.
  2. Cria C:\ponte-dominio\logs\ e C:\ponte-dominio\pendentes\.
  3. Se ainda não existe C:\ponte-dominio\config.ini, cria a partir do config.exemplo.ini (pra você preencher) e
     deixa o arquivo legível só pelo seu usuário (icacls).
  4. Registra a tarefa do Windows "Ponte Domínio": todo dia no horário de -Hora, "py -3 -m ponte rodar --meses 14" com a pasta
     de trabalho C:\ponte-dominio\app. Roda sem ninguém logado e sem guardar a senha do Windows (S4U) e, se o PC
     estava desligado no horário, roda assim que puder. Quem tenta de novo quando o envio falha é a própria ponte,
     não o agendador.
  5. Registra também a tarefa "Ponte Domínio (pedidos)" (30/11/2026): de 5 em 5 minutos, o dia todo,
     "py -3 -m ponte dominio pedidos" — olha se alguém pediu a leitura na tela (o botão "Ler o Domínio agora", em
     Integrações › Domínio) e, se pediu, roda a mesma leitura das 7h, fora das horas das outras tarefas. Quase sempre
     não há pedido: uma pergunta ao sistema e nada no log.

  Com -Receita, a ponte da Receita (Integra Contador do Serpro) em vez da do Domínio: os passos 1 a 3 iguais; se a
  seção [integra] do config.ini ainda não tem as chaves, a senha e o certificado, pergunta aqui mesmo (as chaves e a
  senha sem aparecer na tela, o caminho do .pfx em texto) e grava direto no config.ini — nada passa por chat, tela ou
  log; registra a tarefa "Ponte Receita": de segunda a sexta às 08:30, "py -3 -m ponte receita rodar"; e, com a
  [sistema] chave_ponte vazia (ou a do exemplo), gera a chave da ponte ("py -3 -m ponte chave") e mostra só a
  impressão digital, pra mandar pro Claude da sessão do Samuel (ela não é segredo; a chave nunca aparece).

  Com -Receita -Procurador, pergunta também o procurador (o Autentica Procurador — o LEIA-ME explica): o CPF do
  contador a quem os clientes deram a procuração no e-CAC, o caminho do e-CPF A1 dele (.pfx, que tem de existir) e a
  senha (sem aparecer na tela). Pergunta sempre (é pra configurar ou trocar, como na renovação do e-CPF); com valor no
  config.ini, o Enter mantém o que está lá. Grava só esses campos, lendo o config.ini de novo na hora de gravar.

  Rode num PowerShell aberto como administrador (registrar a tarefa pede).

.PARAMETER Hora
  O horário da rodada, HH:mm (padrão 07:00; com -Receita, 08:30). O banco do Domínio Web é ao vivo (02/11/2026):
  às 07:00 o dia anterior já está inteiro.

.PARAMETER Remover
  Tira as tarefas "Ponte Domínio" e "Ponte Domínio (pedidos)" (com -Receita, só a "Ponte Receita"). Não apaga
  C:\ponte-dominio: a configuração, os logs e os pendentes ficam.

.PARAMETER Receita
  A ponte da Receita (o LEIA-ME explica): pergunta o que falta na [integra] e registra a tarefa "Ponte Receita".

.PARAMETER Procurador
  Com -Receita: pergunta o CPF do procurador, o caminho do e-CPF A1 dele (.pfx) e a senha, e grava na [integra].

.EXAMPLE
  powershell -NoProfile -ExecutionPolicy Bypass -File ponte\instalar.ps1 -Receita -Procurador

.EXAMPLE
  powershell -NoProfile -ExecutionPolicy Bypass -File ponte\instalar.ps1 -Hora 07:30

.EXAMPLE
  powershell -NoProfile -ExecutionPolicy Bypass -File ponte\instalar.ps1 -Remover

.EXAMPLE
  powershell -NoProfile -ExecutionPolicy Bypass -File ponte\instalar.ps1 -Receita

.EXAMPLE
  powershell -NoProfile -ExecutionPolicy Bypass -File ponte\instalar.ps1 -Remover -Receita
#>
param(
  [ValidatePattern('^([01][0-9]|2[0-3]):[0-5][0-9]$')]
  [string]$Hora = '07:00',
  [switch]$Remover,
  [switch]$Receita,
  [switch]$Procurador
)

$ErrorActionPreference = 'Stop'
if ($Procurador -and -not $Receita -and -not $Remover) {
  throw 'O -Procurador vai junto com o -Receita: powershell -NoProfile -ExecutionPolicy Bypass -File ponte\instalar.ps1 -Receita -Procurador'
}
$Base = 'C:\ponte-dominio'
$App = Join-Path $Base 'app'
$NomeTarefa = if ($Receita) { 'Ponte Receita' } else { 'Ponte Domínio' }
$NomePedidos = 'Ponte Domínio (pedidos)'
if ($Receita -and -not $PSBoundParameters.ContainsKey('Hora')) { $Hora = '08:30' }
$Usuario = "$env:USERDOMAIN\$env:USERNAME"

$identidade = [Security.Principal.WindowsIdentity]::GetCurrent()
$ehAdmin = ([Security.Principal.WindowsPrincipal]$identidade).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $ehAdmin) {
  throw 'Rode este script num PowerShell aberto como administrador (registrar a tarefa pede).'
}

if ($Remover) {
  $nomes = if ($Receita) { @($NomeTarefa) } else { @($NomeTarefa, $NomePedidos) }
  foreach ($n in $nomes) {
    if (Get-ScheduledTask -TaskName $n -ErrorAction SilentlyContinue) {
      Unregister-ScheduledTask -TaskName $n -Confirm:$false
      Write-Host "Tarefa '$n' removida."
    } else {
      Write-Host "Não há tarefa '$n' pra remover."
    }
  }
  Write-Host "A pasta $Base (configuração, logs e pendentes) ficou."
  return
}

# o instalador da cópia instalada apagaria a própria pasta antes de copiá-la (e a tarefa ficaria sem a ponte)
$origem = [IO.Path]::GetFullPath($PSScriptRoot).TrimEnd('\')
$appCheio = [IO.Path]::GetFullPath($App).TrimEnd('\')
if ($origem -ieq $appCheio -or $origem.StartsWith($appCheio + '\', [StringComparison]::OrdinalIgnoreCase)) {
  throw "Rode o instalar.ps1 da pasta do repositório, não da cópia instalada em $App (ela seria apagada antes de ser copiada)."
}

$py = (Get-Command py.exe -ErrorAction SilentlyContinue).Source
if (-not $py) {
  throw 'Não achei o py.exe (o lançador do Python). Instale o Python 3.11 ou mais novo, com o lançador.'
}

# 1 e 2. as pastas — a de cima só pro usuário, o SISTEMA e os administradores: embaixo de C:\ ela herdaria
# "Usuários autenticados: Modificar", e qualquer conta do Windows poderia trocar o código que a tarefa roda (e, por
# ele, ler o config.ini) ou ler os pendentes, que têm nome e CNPJ dos clientes
New-Item -ItemType Directory -Force -Path $Base | Out-Null
& icacls $Base /inheritance:r /grant:r "${Usuario}:(OI)(CI)(M)" "*S-1-5-18:(OI)(CI)(F)" "*S-1-5-32-544:(OI)(CI)(F)" | Out-Null
if ($LASTEXITCODE -ne 0) { throw "O icacls não conseguiu deixar $Base só pro usuário $Usuario, o SISTEMA e os administradores." }
foreach ($p in @($App, (Join-Path $Base 'logs'), (Join-Path $Base 'pendentes'))) {
  New-Item -ItemType Directory -Force -Path $p | Out-Null
}

# 1. a ponte desta pasta, por cima da instalada
$destino = Join-Path $App 'ponte'
if (Test-Path $destino) { Remove-Item -Recurse -Force $destino }
Copy-Item -Recurse -Path $PSScriptRoot -Destination $destino
Get-ChildItem -Path $destino -Recurse -Directory -Filter '__pycache__' | Remove-Item -Recurse -Force

# 3. o config.ini: nasce do modelo se não existe; legível só por este usuário
$config = Join-Path $Base 'config.ini'
if (-not (Test-Path $config)) {
  Copy-Item (Join-Path $PSScriptRoot 'config.exemplo.ini') $config
  Write-Host "Criei $config a partir do modelo: preencha antes da primeira rodada."
}
& icacls $config /inheritance:r /grant:r "${Usuario}:(M)" | Out-Null
if ($LASTEXITCODE -ne 0) { throw "O icacls não conseguiu deixar $config só pro usuário $Usuario." }

if ($Receita) {
  # 3b. a [integra]: o que falta (ou ainda é o do exemplo) é perguntado aqui e gravado direto no config.ini. As chaves
  # e a senha vêm com -AsSecureString (não aparecem na tela) e só viram texto na hora de gravar; nada vai pra log.
  function Ler-Ini([string[]]$linhas, [string]$secao, [string]$campo) {
    $dentro = $false
    foreach ($l in $linhas) {
      if ($l -match '^\s*\[(.+?)\]\s*$') { $dentro = ($Matches[1].Trim() -ieq $secao); continue }
      if ($dentro -and $l -match '^\s*([^=;#\s][^=]*?)\s*=\s*(.*)$' -and $Matches[1] -ieq $campo) { return $Matches[2].Trim() }
    }
    return ''
  }
  function Por-Ini([System.Collections.Generic.List[string]]$linhas, [string]$secao, [string]$campo, [string]$valor) {
    $inicio = -1
    for ($i = 0; $i -lt $linhas.Count; $i++) {
      if ($linhas[$i] -match '^\s*\[(.+?)\]\s*$') {
        if ($inicio -ge 0) { break }
        if ($Matches[1].Trim() -ieq $secao) { $inicio = $i }
        continue
      }
      if ($inicio -ge 0 -and $linhas[$i] -match '^\s*([^=;#\s][^=]*?)\s*=' -and $Matches[1] -ieq $campo) {
        $linhas[$i] = "$campo = $valor"
        return
      }
    }
    if ($inicio -lt 0) {
      $linhas.Add('')
      $linhas.Add("[$secao]")
      $linhas.Add("$campo = $valor")
      return
    }
    $linhas.Insert($inicio + 1, "$campo = $valor")
  }
  function Texto-Do-Seguro([Security.SecureString]$s) {
    $p = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($s)
    try { return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($p) }
    finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($p) }
  }
  # o CPF com os dois dígitos verificadores certos (a mesma conta do config.py da ponte)
  function Cpf-Valido([string]$c) {
    if ($c -notmatch '^\d{11}$') { return $false }
    foreach ($n in @(9, 10)) {
      $soma = 0
      for ($i = 0; $i -lt $n; $i++) { $soma += [int][string]$c[$i] * ($n + 1 - $i) }
      $resto = ($soma * 10) % 11
      if ($resto -eq 10) { $resto = 0 }
      if ($resto -ne [int][string]$c[$n]) { return $false }
    }
    return $true
  }

  $exemplo = @(Get-Content -Encoding UTF8 (Join-Path $PSScriptRoot 'config.exemplo.ini'))
  $linhas = New-Object 'System.Collections.Generic.List[string]'
  foreach ($l in @(Get-Content -Encoding UTF8 $config)) { $linhas.Add([string]$l) }
  $perguntas = @(
    @{ campo = 'consumer_key'; texto = 'A consumer_key do Integra Contador (Área do Cliente do Serpro)'; seguro = $true },
    @{ campo = 'consumer_secret'; texto = 'A consumer_secret do Integra Contador'; seguro = $true },
    @{ campo = 'certificado'; texto = 'O caminho do certificado A1 do escritório (.pfx)'; seguro = $false },
    @{ campo = 'senha_certificado'; texto = 'A senha do certificado'; seguro = $true },
    @{ campo = 'cnpj_escritorio'; texto = 'O CNPJ do escritório (só números)'; seguro = $false }
  )
  $mudou = $false
  $respostas = [ordered]@{}
  foreach ($q in $perguntas) {
    $atual = Ler-Ini $linhas.ToArray() 'integra' $q.campo
    if ($atual -and $atual -ne (Ler-Ini $exemplo 'integra' $q.campo)) { continue }
    do {
      if ($q.seguro) {
        $valor = (Texto-Do-Seguro (Read-Host -AsSecureString $q.texto)).Trim()
      } else {
        $valor = (Read-Host $q.texto).Trim().Trim('"')
      }
      $problema = $null
      if (-not $valor) { $problema = 'em branco' }
      elseif ($valor -match '[\r\n]') { $problema = 'tem quebra de linha' }
      elseif ($q.campo -eq 'certificado' -and -not (Test-Path -LiteralPath $valor -PathType Leaf)) { $problema = 'o arquivo não está nesse caminho' }
      elseif ($q.campo -eq 'cnpj_escritorio' -and ($valor -replace '[./\s-]', '') -notmatch '^[0-9A-Za-z]{12}[0-9]{2}$') { $problema = 'não tem os 14 caracteres do CNPJ' }
      if ($problema) { Write-Host "  não serve ($problema) — de novo:" }
    } while ($problema)
    if ($q.campo -eq 'cnpj_escritorio') { $valor = ($valor -replace '[./\s-]', '').ToUpper() }
    if ($q.campo -eq 'certificado') {
      $valor = [IO.Path]::GetFullPath($valor)
      if (-not $valor.StartsWith($Base + '\', [StringComparison]::OrdinalIgnoreCase)) {
        Write-Host "  Aviso: guarde o .pfx dentro de $Base (só você, o SISTEMA e os administradores leem essa pasta)."
      }
    }
    $respostas[$q.campo] = $valor
    $valor = $null
    $mudou = $true
  }
  if ($Procurador) {
    # o procurador (o Autentica Procurador): pergunta sempre — é pra configurar ou trocar (a renovação do e-CPF) —; com
    # valor que serve no config.ini, o Enter mantém. A senha vem sem aparecer na tela, como as chaves.
    Write-Host ''
    Write-Host 'O procurador: o CPF do contador a quem os clientes deram a procuração no e-CAC, o e-CPF A1 dele e a senha.'
    Write-Host '  Pra colar a senha, use o botão direito do mouse (o Ctrl+V não cola nela: entra um asterisco só).'
    $perguntasProc = @(
      @{ campo = 'procurador_cpf'; texto = 'O CPF do procurador (só números)'; seguro = $false },
      @{ campo = 'procurador_certificado'; texto = 'O caminho do e-CPF A1 do procurador (.pfx)'; seguro = $false },
      @{ campo = 'procurador_senha'; texto = 'A senha do e-CPF do procurador'; seguro = $true }
    )
    foreach ($q in $perguntasProc) {
      $atual = Ler-Ini $linhas.ToArray() 'integra' $q.campo
      $atualServe = [bool]$atual
      if ($q.campo -eq 'procurador_cpf') { $atualServe = Cpf-Valido ($atual -replace '[.\s-]', '') }
      elseif ($q.campo -eq 'procurador_certificado') { $atualServe = [bool]$atual -and (Test-Path -LiteralPath $atual -PathType Leaf) }
      $texto = $q.texto
      if ($atualServe) { $texto = $texto + ' (Enter mantém o que está no config.ini)' }
      $atual = $null
      do {
        if ($q.seguro) {
          $valor = (Texto-Do-Seguro (Read-Host -AsSecureString $texto)).Trim()
        } else {
          $valor = (Read-Host $texto).Trim().Trim('"')
        }
        $problema = $null
        if (-not $valor) { if (-not $atualServe) { $problema = 'em branco' } }
        elseif ($valor -match '[\r\n]') { $problema = 'tem quebra de linha' }
        elseif ($q.campo -eq 'procurador_cpf' -and -not (Cpf-Valido ($valor -replace '[.\s-]', ''))) { $problema = 'não é um CPF: 11 números, com o dígito verificador certo' }
        elseif ($q.campo -eq 'procurador_certificado' -and -not (Test-Path -LiteralPath $valor -PathType Leaf)) { $problema = 'o arquivo não está nesse caminho' }
        if ($problema) { Write-Host "  não serve ($problema) — de novo:" }
      } while ($problema)
      if (-not $valor) { continue }                       # o Enter: fica o que está no config.ini
      if ($q.campo -eq 'procurador_cpf') { $valor = $valor -replace '[.\s-]', '' }
      if ($q.campo -eq 'procurador_certificado') {
        $valor = [IO.Path]::GetFullPath($valor)
        if (-not $valor.StartsWith($Base + '\', [StringComparison]::OrdinalIgnoreCase)) {
          Write-Host "  Aviso: guarde o .pfx dentro de $Base (só você, o SISTEMA e os administradores leem essa pasta)."
        }
      }
      $respostas[$q.campo] = $valor
      $valor = $null
      $mudou = $true
    }
  }
  if ($mudou) {
    # o config.ini é lido de novo só agora: a janela pode ficar horas esperando as respostas, e o que mudou nele nesse
    # meio tempo não pode voltar ao que era quando ela abriu (02/11/2026: a conexão do Domínio trocada às 13h49, com a
    # janela aberta desde as 13h36, voltaria à antiga). Só os campos respondidos são trocados.
    $linhas = New-Object 'System.Collections.Generic.List[string]'
    foreach ($l in @(Get-Content -Encoding UTF8 $config)) { $linhas.Add([string]$l) }
    foreach ($campo in @($respostas.Keys)) { Por-Ini $linhas 'integra' $campo ($respostas[$campo]) }
    [IO.File]::WriteAllLines($config, $linhas.ToArray(), (New-Object Text.UTF8Encoding $false))
    $respostas.Clear()
    Write-Host "A [integra] de $config foi preenchida (os valores não aparecem aqui)."
  } elseif ($Procurador) {
    Write-Host "A [integra] de $config ficou como estava (o Enter manteve o procurador)."
  } else {
    Write-Host "A [integra] de $config já tinha as chaves, o certificado e o CNPJ: não perguntei nada."
  }
  $linhas = $null
  $ambiente = Ler-Ini @(Get-Content -Encoding UTF8 $config) 'integra' 'ambiente'
  # o Python escreve no stderr quando falta a biblioteca: no PowerShell 5.1, com 'Stop', isso derrubaria o script
  $ErrorActionPreference = 'Continue'
  & $py -3 -c 'import cryptography, pypdf' 2>$null | Out-Null
  $faltaBiblioteca = $LASTEXITCODE -ne 0
  $ErrorActionPreference = 'Stop'
  if ($faltaBiblioteca) {
    Write-Host 'Aviso: falta o cryptography ou o pypdf. Instale com: py -3 -m pip install cryptography pypdf'
  }
}

# 4. a tarefa
if ($Receita) {
  $acao = New-ScheduledTaskAction -Execute $py -Argument '-3 -m ponte receita rodar' -WorkingDirectory $App
  $gatilho = New-ScheduledTaskTrigger -Weekly -DaysOfWeek Monday, Tuesday, Wednesday, Thursday, Friday -At $Hora
  $limite = New-TimeSpan -Hours 4
  $descricao = 'Consulta a Receita pelo Integra Contador do Serpro (só consulta) e manda pro sistema só os campos do contrato. Logs em C:\ponte-dominio\logs.'
} else {
  # 14 meses: o mês de hoje, o passado (ainda em fechamento) e os 12 de antes deles, que a precificação usa — lidos de
  # novo todo dia, pra nota e lançamento que entram atrasados no Domínio chegarem ao sistema (02/11/2026)
  $acao = New-ScheduledTaskAction -Execute $py -Argument '-3 -m ponte rodar --meses 14' -WorkingDirectory $App
  $gatilho = New-ScheduledTaskTrigger -Daily -At $Hora
  $limite = New-TimeSpan -Hours 2
  $descricao = 'Lê o banco do Domínio Web, soma por empresa e por mês (os últimos 14 meses) e manda só os totais pro sistema. Logs em C:\ponte-dominio\logs.'
}
$quem = New-ScheduledTaskPrincipal -UserId $Usuario -LogonType S4U -RunLevel Limited
$ajustes = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
  -MultipleInstances IgnoreNew -ExecutionTimeLimit $limite
Register-ScheduledTask -TaskName $NomeTarefa -Action $acao -Trigger $gatilho -Principal $quem -Settings $ajustes `
  -Description $descricao -Force | Out-Null

if (-not $Receita) {
  # 5. o pedido de leitura fora da hora (30/11/2026, o botão "Ler o Domínio agora"): de 5 em 5 minutos, o dia todo. As
  # horas das outras tarefas e a outra tarefa rodando, quem confere é o ponte\pedidos.py. Sem o "executar assim que
  # possível" (a próxima vez já é em 5 minutos); o limite de 1 hora cobre a leitura, que leva uns 15 minutos.
  $acaoP = New-ScheduledTaskAction -Execute $py -Argument '-3 -m ponte dominio pedidos' -WorkingDirectory $App
  $gatilhoP = New-ScheduledTaskTrigger -Daily -At '00:00'
  $gatilhoP.Repetition = (New-ScheduledTaskTrigger -Once -At '00:00' -RepetitionInterval (New-TimeSpan -Minutes 5) `
    -RepetitionDuration (New-TimeSpan -Hours 24)).Repetition
  $ajustesP = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
    -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Hours 1)
  Register-ScheduledTask -TaskName $NomePedidos -Action $acaoP -Trigger $gatilhoP -Principal $quem -Settings $ajustesP `
    -Description 'Olha de 5 em 5 minutos se alguém pediu a leitura do Domínio na tela (o botão "Ler o Domínio agora", em Integrações) e, se pediu, roda a mesma leitura das 7h. Logs em C:\ponte-dominio\logs.' `
    -Force | Out-Null
}

if ($Receita) {
  # o nome do PC fica fora do que aparece na tela: o registro das filas vai pro repositório, que é público
  Write-Host "Tarefa '$NomeTarefa' registrada: de segunda a sexta às $Hora, com o usuário de agora (sem guardar senha)."
  if ($ambiente -ne 'producao') {
    Write-Host "Atenção: o [integra] ambiente ainda não é producao — a tarefa não manda nada até ele ser trocado (o LEIA-ME,"
    Write-Host '  "O primeiro uso": liga direto na carteira toda e a conferência é pelo sistema, depois da primeira rodada).'
  }
  # a chave da ponte nasce aqui: com o chave_ponte vazio (ou o do exemplo), o "ponte chave" gera e grava no config.ini
  # e mostra só a impressão digital, que o sistema guarda — a chave mesmo não aparece
  $chaveAtual = Ler-Ini @(Get-Content -Encoding UTF8 $config) 'sistema' 'chave_ponte'
  if (-not $chaveAtual -or $chaveAtual -eq (Ler-Ini $exemplo 'sistema' 'chave_ponte')) {
    $ErrorActionPreference = 'Continue'
    Push-Location $App
    try { & $py -3 -m ponte chave } finally { Pop-Location }
    $ErrorActionPreference = 'Stop'
    if ($LASTEXITCODE -ne 0) { Write-Host "Aviso: não consegui gerar a chave da ponte — rode, em $App : py -3 -m ponte chave" }
  } else {
    Write-Host 'A chave da ponte já existe no config.ini (py -3 -m ponte chave mostra a impressão digital).'
  }
  Write-Host "Depois de trocar o ambiente pra producao, rode, em $App :"
  Write-Host '  py -3 -m ponte receita conferir'
  Write-Host '  py -3 -m ponte receita rodar'
  if ($Procurador) {
    Write-Host 'No conferir, o procurador: os três campos "preenchido", a linha "Procurador:" com o titular e a validade do'
    Write-Host '  e-CPF, e "Token do procurador: ok".'
  }
} else {
  Write-Host "Tarefa '$NomeTarefa' registrada: todo dia às $Hora (os últimos 14 meses), com o usuário de agora (sem guardar senha)."
  Write-Host "Tarefa '$NomePedidos' registrada: de 5 em 5 minutos (o botão `"Ler o Domínio agora`" da tela), com o usuário de agora."
  Write-Host "Antes da primeira rodada: preencha $config e rode, em $App :"
  Write-Host '  py -3 -m ponte conferir'
  Write-Host '  py -3 -m ponte rodar --sem-enviar'
}
