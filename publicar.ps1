# ============================================================
#  publicar.ps1 - Aniversariantes (app universal de aniversarios)
#
#  ONDE FICA CADA COISA
#   - CODIGO  -> GitHub do desenvolvedor (ex.: adiltonandreapps)
#   - DADOS   -> conta Google da instituicao (planilha, fotos,
#                cartoes, modelos e o proprio app publicado)
#  Nenhum dado de colaborador vai para o GitHub.
#
#  Uso (na pasta do projeto):
#    powershell -ExecutionPolicy Bypass -File .\publicar.ps1
#    powershell -ExecutionPolicy Bypass -File .\publicar.ps1 -Mensagem "Ajusta cartao"
#    ... -SoAppsScript   (nao mexe no Git)
#    ... -SoGit          (nao envia para o Apps Script)
#    ... -Loja           (gera e publica a VERSAO ONLINE no GitHub Pages:
#                         https://<usuario>.github.io/<repositorio>/ )
#    ... -Robo           (publica o ROBO DOS STORIES na conta do desenvolvedor,
#                         grava o endereco dele no site e publica o site)
#    ... -TrocarConta    (passa a usar outra conta Google / outra planilha;
#                         a configuracao antiga fica guardada em backups\)
#
#  PROTECOES CONTRA PERDA
#   1. Antes de tudo, guarda uma copia do codigo local em backups\
#   2. Antes de enviar, baixa a versao que esta no Google para backups\
#   3. Confere se o Google esta na conta da instituicao
#   4. Confere se o GitHub esta na conta do desenvolvedor
#   5. Nunca usa "push --force": se o GitHub tiver algo novo, junta primeiro
# ============================================================
param(
  [string]$Mensagem = "",
  [switch]$SoAppsScript,
  [switch]$SoGit,
  [switch]$TrocarConta,
  [switch]$Loja,
  [switch]$Robo
)
if ($Robo) { $Loja = $true }
if ($Loja -and -not $SoAppsScript) { $SoGit = $true }   # -Loja publica so o site (use sem -Loja para o Apps Script)
$PADRAO_GOOGLE = "adiltonandreapps@gmail.com"
$PADRAO_GITHUB = "adiltonandreapps"
$PADRAO_REPO   = "aniversariantes"

$ErrorActionPreference = "Continue"   # erros tratados manualmente (compativel com PowerShell 5.1)
Set-Location -Path $PSScriptRoot
if (-not $Mensagem) { $Mensagem = "Atualizacao " + (Get-Date -Format "dd/MM/yyyy HH:mm") }
$carimbo = Get-Date -Format "yyyy-MM-dd_HHmm"

function Titulo($t) { Write-Host ""; Write-Host "==== $t ====" -ForegroundColor Cyan }
function Ok($t)     { Write-Host "[OK] $t" -ForegroundColor Green }
function Aviso($t)  { Write-Host "[!]  $t" -ForegroundColor Yellow }
function Erro($t)   { Write-Host "[X]  $t" -ForegroundColor Red }
function Tem($cmd)  { return [bool](Get-Command $cmd -ErrorAction SilentlyContinue) }
function SalvarSemBOM($caminho, $texto) {
  [IO.File]::WriteAllText((Join-Path $PSScriptRoot $caminho), $texto, (New-Object System.Text.UTF8Encoding($false)))
}
function EmailDe($texto) {
  $m = [regex]::Match([string]$texto, '[\w.+-]+@[\w-]+(\.[\w-]+)+')
  if ($m.Success) { return $m.Value.ToLower() } else { return "" }
}

# O clasp 3.2+ recusa o envio ("Content directory is a symlink") quando o caminho
# digitado difere do caminho real no disco (maiusculas/minusculas, nome curto, atalho).
# Por isso o script trabalha sempre a partir do caminho real da pasta.
if (Tem "node") {
  $real = (node -e "process.stdout.write(require('fs').realpathSync.native(process.argv[1]))" "$PSScriptRoot" 2>$null)
  if ($real -and ($real -cne (Get-Location).Path)) { Set-Location -LiteralPath $real }
}

# ------------------------------------------------------------
#  0. CONFIGURACAO LOCAL (fica so neste computador, fora do Git)
# ------------------------------------------------------------
$arqCfg = ".publicar.json"
$cfg = $null
if (Test-Path $arqCfg) { try { $cfg = Get-Content $arqCfg -Raw | ConvertFrom-Json } catch { $cfg = $null } }

# --- Trocar de conta: guarda a configuracao antiga (nada e apagado) ---
if ($TrocarConta -and $cfg) {
  $pastaAntiga = "backups\conta-anterior_$carimbo"
  New-Item -ItemType Directory -Force -Path $pastaAntiga | Out-Null
  foreach ($a in @(".publicar.json", ".clasp.json", ".deploy-id")) {
    if (Test-Path $a) { Move-Item $a (Join-Path $pastaAntiga $a) -Force }
  }
  Ok "Configuracao da conta anterior ($($cfg.contaGoogle)) guardada em $pastaAntiga"
  $repoAnterior = $cfg.repo
  $cfg = $null
}

if (-not $cfg) {
  Titulo "Configuracao (so na primeira vez ou ao trocar de conta)"
  Write-Host "Isso fica salvo apenas neste computador."
  $g = Read-Host "E-mail Google que vai GUARDAR OS DADOS (dono da planilha) [ENTER = $PADRAO_GOOGLE]"
  if (-not $g) { $g = $PADRAO_GOOGLE }
  $u = Read-Host "Seu usuario do GitHub [ENTER = $PADRAO_GITHUB]"
  if (-not $u) { $u = $PADRAO_GITHUB }
  $r = Read-Host "Nome do repositorio no GitHub [ENTER = $PADRAO_REPO]"
  if (-not $r) { $r = $PADRAO_REPO }
  $cfg = [pscustomobject]@{ contaGoogle = $g.Trim().ToLower(); github = $u.Trim(); repo = $r.Trim() }
  SalvarSemBOM $arqCfg ($cfg | ConvertTo-Json)
  Ok "Configuracao salva em $arqCfg"
}
if (-not $repoAnterior) { $repoAnterior = "aniversariantes-camara" }
Write-Host ""
Write-Host "  Dados (Google): $($cfg.contaGoogle)" -ForegroundColor Gray
Write-Host "  Codigo (GitHub): github.com/$($cfg.github)/$($cfg.repo)" -ForegroundColor Gray

# Arquivos que NUNCA vao para o GitHub
$ignorar = @(".clasp.json", ".deploy-id", ".publicar.json", "robo/.instalado", "robo/.claspignore", "backups/", "*.zip", "*.xlsx", "*.xls", "*.csv",
             "*.jpg", "*.jpeg", "*.png", "*.heic", "node_modules/", "Thumbs.db", "desktop.ini",
             "!docs/icones/*.png", "!loja/icones/*.png", "!docs/manual/img/*.png", "!loja/manual/img/*.png")
SalvarSemBOM ".gitignore" (($ignorar -join "`n") + "`n")

# ------------------------------------------------------------
#  1. COPIA DE SEGURANCA DO CODIGO LOCAL
# ------------------------------------------------------------
Titulo "Copia de seguranca"
New-Item -ItemType Directory -Force -Path "backups" | Out-Null
$arquivosCodigo = @("Code.gs", "Base916.gs", "Index.html", "Estilo.html", "Script.html", "appsscript.json", "README.md", "publicar.ps1") |
  Where-Object { Test-Path $_ }
if ($arquivosCodigo) {
  Compress-Archive -Path $arquivosCodigo -DestinationPath "backups\codigo-local_$carimbo.zip" -Force
  Ok "Codigo local guardado em backups\codigo-local_$carimbo.zip"
}

# ------------------------------------------------------------
#  2. GOOGLE APPS SCRIPT (conta da instituicao)
# ------------------------------------------------------------
if (-not $SoGit) {
  Titulo "Google Apps Script (conta da instituicao)"

  if (-not (Tem "node")) { throw "Node.js nao encontrado. Instale em https://nodejs.org (versao LTS) e rode de novo." }
  if (-not (Tem "clasp")) {
    Aviso "Instalando o clasp (ferramenta do Google para Apps Script)..."
    npm install -g @google/clasp
  }

  $clasprc = Join-Path $env:USERPROFILE ".clasprc.json"
  if (-not (Test-Path $clasprc)) {
    Aviso "Primeiro acesso: ative a 'API do Google Apps Script' NA CONTA $($cfg.contaGoogle) em:"
    Write-Host "      https://script.google.com/home/usersettings"
    Read-Host "Pressione ENTER depois de ativar"
    clasp login
  }

  # --- Confere a conta Google logada ---
  $quem = (clasp show-authorized-user 2>&1 | Out-String)
  if (-not (EmailDe $quem)) { $quem = (clasp login --status 2>&1 | Out-String) }
  $contaAtual = EmailDe $quem
  if ($contaAtual -ne $cfg.contaGoogle) {
    Aviso "O clasp esta na conta '$contaAtual', mas os dados ficam na conta '$($cfg.contaGoogle)'."
    $resp = Read-Host "Trocar agora para $($cfg.contaGoogle)? (S/N)"
    if ($resp -match '^[sS]') {
      clasp logout
      Write-Host "No navegador, entre com $($cfg.contaGoogle)." -ForegroundColor Yellow
      clasp login
      $quem = (clasp show-authorized-user 2>&1 | Out-String)
      if (-not (EmailDe $quem)) { $quem = (clasp login --status 2>&1 | Out-String) }
      $contaAtual = EmailDe $quem
    }
    if ($contaAtual -ne $cfg.contaGoogle) {
      Erro "Envio ao Google cancelado para nao misturar contas. Nada foi alterado."
      Write-Host "     Se a conta dos dados mudou, rode:  .\publicar.ps1 -TrocarConta"
      exit 1
    }
  }
  Ok "Conta Google: $contaAtual"

  if (-not (Test-Path ".clasp.json")) {
    Write-Host "Abra a planilha (conta $($cfg.contaGoogle)) > Extensoes > Apps Script > Configuracoes do projeto"
    $sid = Read-Host "Cole aqui o 'ID do script'"
    SalvarSemBOM ".clasp.json" ("{`"scriptId`":`"" + $sid.Trim() + "`",`"rootDir`":`".`"}")
    Ok ".clasp.json criado"
  }
  $scriptId = (Get-Content ".clasp.json" -Raw | ConvertFrom-Json).scriptId

  # --- Baixa a versao que esta no Google ANTES de enviar (backup) ---
  $pastaBkp = "backups\apps-script_$carimbo"
  New-Item -ItemType Directory -Force -Path $pastaBkp | Out-Null
  [IO.File]::WriteAllText((Join-Path $PSScriptRoot "$pastaBkp\.clasp.json"),
    "{`"scriptId`":`"$scriptId`",`"rootDir`":`".`"}", (New-Object System.Text.UTF8Encoding($false)))
  Push-Location $pastaBkp
  clasp pull 2>&1 | Out-Null
  $okPull = ($LASTEXITCODE -eq 0) -and (Get-ChildItem -File | Where-Object { $_.Name -ne ".clasp.json" })
  Pop-Location
  if ($okPull) { Ok "Versao atual do Google guardada em $pastaBkp" }
  else {
    Erro "Nao consegui baixar a versao atual do Google para backup."
    $resp = Read-Host "Continuar mesmo assim? (S/N)"
    if ($resp -notmatch '^[sS]') { Write-Host "Cancelado. Nada foi alterado."; exit 1 }
  }

  # --- Envia o codigo ---
  SalvarSemBOM ".claspignore" "**/**`n!Code.gs`n!Base916.gs`n!Index.html`n!Estilo.html`n!Script.html`n!appsscript.json`n"
  if (-not (Test-Path "Base916.gs")) { throw "Arquivo Base916.gs nao encontrado. Extraia o zip completo nesta pasta." }

  clasp push --force
  if ($LASTEXITCODE -ne 0) {
    Aviso "Se apareceu 'The caller does not have permission':"
    Write-Host "  1) Ative a API do Apps Script na conta $($cfg.contaGoogle): https://script.google.com/home/usersettings"
    Write-Host "  2) Confirme que a planilha pertence (ou esta compartilhada como editor) a $($cfg.contaGoogle)"
    throw "Falha no clasp push."
  }
  Ok "Codigo enviado ao Apps Script da conta $($cfg.contaGoogle)"

  # ---- Publica o App da Web (o link continua o mesmo) ----
  $arqDeploy = ".deploy-id"
  $did = ""
  if (Test-Path $arqDeploy) { $did = (Get-Content $arqDeploy -Raw).Trim() }
  if ($did -and $did -notmatch '^AKfy[\w-]+$') { Aviso "ID de implantacao invalido ($did). Vou procurar o correto."; $did = "" }

  if (-not $did) {
    $lista = (clasp deployments 2>&1 | Out-String)
    $achadas = [regex]::Matches($lista, '-\s+(AKfy[\w-]+)\s+@(\d+)') |
      ForEach-Object { [pscustomobject]@{ Id = $_.Groups[1].Value; Versao = [int]$_.Groups[2].Value } } |
      Sort-Object Versao -Descending
    if ($achadas) { $did = $achadas[0].Id; Ok "Implantacao encontrada: $did" }
    else {
      Aviso "Nenhuma implantacao encontrada. Criando o App da Web..."
      clasp deploy -d $Mensagem
      $lista = (clasp deployments 2>&1 | Out-String)
      $achadas = [regex]::Matches($lista, '-\s+(AKfy[\w-]+)\s+@(\d+)') |
        ForEach-Object { [pscustomobject]@{ Id = $_.Groups[1].Value; Versao = [int]$_.Groups[2].Value } } |
        Sort-Object Versao -Descending
      if ($achadas) { $did = $achadas[0].Id }
    }
    if ($did) { SalvarSemBOM $arqDeploy $did }
  }

  if ($did) {
    clasp deploy -i $did -d $Mensagem
    $codDeploy = $LASTEXITCODE
    $saida = (clasp deployments 2>&1 | Out-String)
    if ($codDeploy -eq 0 -and $saida -match [regex]::Escape($did)) {
      $url = "https://script.google.com/macros/s/$did/exec"
      Ok "App da Web atualizado (mesmo link)"
      Write-Host ""; Write-Host "  Link do app: $url" -ForegroundColor Green; Write-Host ""
      try { Start-Process $url } catch { }
    } else {
      Remove-Item $arqDeploy -ErrorAction SilentlyContinue
      Aviso "Nao foi possivel atualizar a implantacao. Rode o script de novo; se repetir, me envie um print desta tela."
    }
  } else {
    Aviso "Nao consegui encontrar nem criar a implantacao. Me envie um print desta tela."
  }
}

# ------------------------------------------------------------
#  2b. ROBO DOS STORIES (Apps Script na conta do DESENVOLVEDOR)
#      Publica os stories no Instagram e no WhatsApp no horario.
# ------------------------------------------------------------
if ($Robo) {
  Titulo "Robo dos stories (conta do desenvolvedor)"
  if (-not (Tem "node")) { throw "Node.js nao encontrado. Instale em https://nodejs.org (versao LTS) e rode de novo." }
  if (-not (Tem "clasp")) { Aviso "Instalando o clasp (ferramenta do Google para Apps Script)..."; npm install -g @google/clasp }
  $clasprc = Join-Path $env:USERPROFILE ".clasprc.json"
  if (-not (Test-Path $clasprc)) {
    Aviso "Primeiro acesso: ative a 'API do Google Apps Script' NA CONTA $PADRAO_GOOGLE em:"
    Write-Host "      https://script.google.com/home/usersettings"
    Read-Host "Pressione ENTER depois de ativar"
    clasp login
  }
  $quem = (clasp show-authorized-user 2>&1 | Out-String)
  if (-not (EmailDe $quem)) { $quem = (clasp login --status 2>&1 | Out-String) }
  $contaRobo = EmailDe $quem
  if ($contaRobo -ne $PADRAO_GOOGLE) {
    Aviso "O clasp esta na conta '$contaRobo'. O robo precisa ficar na conta do desenvolvedor ($PADRAO_GOOGLE)."
    $resp = Read-Host "Trocar agora para $PADRAO_GOOGLE? (S/N)"
    if ($resp -match '^[sS]') {
      clasp logout
      Write-Host "No navegador, entre com $PADRAO_GOOGLE." -ForegroundColor Yellow
      clasp login
      $quem = (clasp show-authorized-user 2>&1 | Out-String)
      if (-not (EmailDe $quem)) { $quem = (clasp login --status 2>&1 | Out-String) }
      $contaRobo = EmailDe $quem
    }
    if ($contaRobo -ne $PADRAO_GOOGLE) { Erro "Robo cancelado para nao misturar contas. Nada foi alterado."; exit 1 }
  }
  Ok "Conta do robo: $contaRobo"
  if (-not (Test-Path "robo\Robo.gs")) { throw "Pasta robo\ nao encontrada. Extraia o zip completo nesta pasta." }

  $urlRobo = ""; $scriptIdRobo = ""
  Push-Location robo
  try {
    if (-not (Test-Path ".clasp.json")) {
      # O clasp procura .clasp.json nas pastas acima (e acharia o do app da Camara).
      # Por isso o projeto do robo e criado numa pasta temporaria, fora do projeto.
      $tmpRobo = Join-Path ([IO.Path]::GetTempPath()) ("aniv-robo-" + (Get-Date -Format "yyyyMMddHHmmss"))
      New-Item -ItemType Directory -Force -Path $tmpRobo | Out-Null
      Push-Location $tmpRobo
      try { clasp create --type standalone --title "Aniversariantes - Robo dos stories" --rootDir . } finally { Pop-Location }
      $novo = Join-Path $tmpRobo ".clasp.json"
      $sidRobo = ""
      if (Test-Path $novo) { $sidRobo = (Get-Content $novo -Raw | ConvertFrom-Json).scriptId }
      Remove-Item $tmpRobo -Recurse -Force -ErrorAction SilentlyContinue
      if (-not $sidRobo) { throw "Nao consegui criar o projeto do robo (clasp create). Me envie um print desta tela." }
      SalvarSemBOM "robo\.clasp.json" ("{`"scriptId`":`"" + $sidRobo + "`",`"rootDir`":`".`"}")
      Ok "Projeto do robo criado na conta $contaRobo"
    }
    $scriptIdRobo = (Get-Content ".clasp.json" -Raw | ConvertFrom-Json).scriptId
    SalvarSemBOM "robo\.claspignore" "**/**`n!Robo.gs`n!appsscript.json`n"
    clasp push --force
    if ($LASTEXITCODE -ne 0) { throw "Falha ao enviar o robo (clasp push)." }
    Ok "Codigo do robo enviado"

    $did = ""
    if (Test-Path ".deploy-id") { $did = (Get-Content ".deploy-id" -Raw).Trim() }
    if ($did -notmatch '^AKfy[\w-]+$') { $did = "" }
    if (-not $did) {
      clasp deploy -d "Robo: $Mensagem"
      $lista = (clasp deployments 2>&1 | Out-String)
      $achadas = [regex]::Matches($lista, '-\s+(AKfy[\w-]+)\s+@(\d+)') |
        ForEach-Object { [pscustomobject]@{ Id = $_.Groups[1].Value; Versao = [int]$_.Groups[2].Value } } |
        Sort-Object Versao -Descending
      if ($achadas) { $did = $achadas[0].Id; SalvarSemBOM "robo\.deploy-id" $did }
    } else {
      clasp deploy -i $did -d "Robo: $Mensagem"
      if ($LASTEXITCODE -ne 0) { Remove-Item ".deploy-id" -ErrorAction SilentlyContinue; throw "Nao consegui atualizar o robo. Rode de novo; se repetir, me envie um print." }
    }
    if (-not $did) { throw "Nao consegui publicar o robo. Me envie um print desta tela." }
    $urlRobo = "https://script.google.com/macros/s/$did/exec"
  } finally { Pop-Location }
  Ok "Robo publicado: $urlRobo"

  if (Test-Path "docs\config-loja.js") {
    $c = Get-Content "docs\config-loja.js" -Raw -Encoding UTF8
    if ($c -match "ROBO_URL:\s*'[^']*'") { $c = $c -replace "ROBO_URL:\s*'[^']*'", "ROBO_URL: '$urlRobo'" }
    else { $c = $c -replace "(LICENCAS_ID:\s*'[^']*')", ("`$1,`r`n  ROBO_URL: '" + $urlRobo + "'") }
    SalvarSemBOM "docs\config-loja.js" $c
    Ok "Endereco do robo gravado em docs\config-loja.js"
  } else {
    Aviso "docs\config-loja.js ainda nao existe: rode .\publicar.ps1 -Loja uma vez e depois -Robo de novo."
  }

  if (-not (Test-Path "robo\.instalado")) {
    Write-Host ""
    Write-Host "  FALTA 1 PASSO (so na primeira vez):" -ForegroundColor Yellow
    Write-Host "  1) Vai abrir o editor do robo. No alto, escolha a funcao 'instalar' e clique em Executar."
    Write-Host "  2) Autorize com a conta $contaRobo (se aparecer 'App nao verificado': Avancado > Acessar)."
    Write-Host "  Editor: https://script.google.com/d/$scriptIdRobo/edit"
    try { Start-Process "https://script.google.com/d/$scriptIdRobo/edit" } catch { }
    $r = Read-Host "Ja executou 'instalar' e autorizou? (S/N)"
    if ($r -match '^[sS]') { SalvarSemBOM "robo\.instalado" (Get-Date -Format s); Ok "Robo instalado" }
    else { Aviso "Sem rodar 'instalar' o robo nao publica. Faca isso quando puder (o link esta acima)." }
  }
  Write-Host "  Depois, no app: Painel do desenvolvedor > Robo dos stories > cole os dados do app da Meta." -ForegroundColor Cyan
}

# ------------------------------------------------------------
#  3. GITHUB (conta do desenvolvedor) - somente codigo
# ------------------------------------------------------------
if (-not $SoAppsScript) {
  Titulo "GitHub (somente o codigo)"
  if (-not (Tem "git")) { throw "Git nao encontrado. Instale em https://git-scm.com/download/win" }
  $urlRepo = "https://github.com/$($cfg.github)/$($cfg.repo).git"

  if (-not (Test-Path ".git")) { git init -b main | Out-Null; Ok "Repositorio Git criado" }

  # Autor dos commits = desenvolvedor (nunca a conta da instituicao)
  $emailGit = git config user.email
  if (-not $emailGit -or $emailGit -eq $cfg.contaGoogle) {
    $e = Read-Host "Seu e-mail para os commits [ENTER = adiltonandre@gmail.com]"
    if (-not $e) { $e = "adiltonandre@gmail.com" }
    $n = Read-Host "Seu nome para os commits [ENTER = Adilton Andre]"
    if (-not $n) { $n = "Adilton Andre" }
    git config user.email $e; git config user.name $n
  }

  # --- Versao online: gera o site em docs/ ---
  if ($Loja) {
    if (-not (Tem "node")) { throw "Node.js nao encontrado. Instale em https://nodejs.org" }
    node loja/build-loja.js
    if ($LASTEXITCODE -ne 0) { throw "Falha ao gerar a versao online." }
    $cfgLoja = Get-Content "docs\config-loja.js" -Raw
    if ($cfgLoja -match "CLIENT_ID:\s*''") { Aviso "docs\config-loja.js ainda sem CLIENT_ID: o site vai abrir com 'Configuracao pendente' (veja PUBLICAR-ONLINE.md)." }
    Ok "Versao online gerada em docs\"
  }

  # Tira do Git qualquer arquivo de dados que tenha entrado antes (o arquivo continua no computador)
  foreach ($p in @(".clasp.json", ".deploy-id", ".publicar.json")) {
    if (git ls-files $p) { git rm --cached -q $p; Aviso "$p removido do Git (continua no computador)" }
  }
  if (git ls-files backups) { git rm -r --cached -q backups; Aviso "Pasta backups removida do Git (continua no computador)" }

  git add -A
  git diff --cached --quiet
  if ($LASTEXITCODE -ne 0) { git commit -q -m $Mensagem; Ok "Commit: $Mensagem" } else { Aviso "Nada novo para commitar." }

  # --- Confere a conta do GitHub ---
  if (Tem "gh") {
    $login = (gh api user --jq .login 2>$null)
    if (-not $login) { gh auth login; $login = (gh api user --jq .login 2>$null) }
    if ($login -and $login -ne $cfg.github) {
      Aviso "O GitHub CLI esta na conta '$login', mas o codigo vai para '$($cfg.github)'."
      gh auth switch --user $cfg.github 2>$null | Out-Null
      $login = (gh api user --jq .login 2>$null)
      if ($login -ne $cfg.github) {
        Write-Host "Entre com a conta $($cfg.github):" -ForegroundColor Yellow
        gh auth login
        $login = (gh api user --jq .login 2>$null)
      }
    }
    if ($login -ne $cfg.github) { Erro "GitHub nao esta na conta $($cfg.github). Envio ao GitHub cancelado (o commit ficou salvo no computador)."; exit 1 }
    Ok "Conta GitHub: $login"
  }

  # --- Repositorio com nome antigo? Renomeia no GitHub (historico e mantido; o GitHub redireciona o link antigo) ---
  if ((Tem "gh") -and ($repoAnterior -ne $cfg.repo)) {
    gh repo view "$($cfg.github)/$($cfg.repo)" 2>$null | Out-Null
    $novoExiste = ($LASTEXITCODE -eq 0)
    gh repo view "$($cfg.github)/$repoAnterior" 2>$null | Out-Null
    $antigoExiste = ($LASTEXITCODE -eq 0)
    if ($antigoExiste -and -not $novoExiste) {
      gh repo rename $cfg.repo -R "$($cfg.github)/$repoAnterior" --yes
      if ($LASTEXITCODE -eq 0) {
        Ok "Repositorio renomeado: $repoAnterior -> $($cfg.repo) (todo o historico foi mantido)"
        git remote set-url origin $urlRepo 2>$null
      } else { Aviso "Nao consegui renomear o repositorio $repoAnterior. Vou seguir com $($cfg.repo)." }
    }
  }

  # --- Remoto 'origin' deve apontar para o repositorio do desenvolvedor ---
  $origemAtual = (git remote get-url origin 2>$null)
  if ($origemAtual -and ($origemAtual -notmatch [regex]::Escape("github.com/$($cfg.github)/$($cfg.repo)"))) {
    Aviso "O remoto 'origin' aponta para $origemAtual"
    git remote rename origin origem-antiga
    Aviso "Ele foi mantido com o nome 'origem-antiga' (nada foi apagado)."
    $origemAtual = ""
  }

  if (-not $origemAtual) {
    $existe = $false
    if (Tem "gh") { gh repo view "$($cfg.github)/$($cfg.repo)" 2>$null | Out-Null; $existe = ($LASTEXITCODE -eq 0) }
    if (-not $existe -and (Tem "gh")) {
      gh repo create "$($cfg.github)/$($cfg.repo)" --private --source . --remote origin
      if ($LASTEXITCODE -ne 0) { throw "Falha ao criar o repositorio no GitHub." }
      Ok "Repositorio privado criado: https://github.com/$($cfg.github)/$($cfg.repo)"
    } else {
      git remote add origin $urlRepo
    }
  }

  # --- Nunca sobrescreve o que ja esta no GitHub ---
  git fetch origin 2>$null | Out-Null
  $temRemoto = (git ls-remote --heads origin main 2>$null)
  if ($temRemoto) {
    $atras = [int](git rev-list --count "HEAD..origin/main" 2>$null)
    if ($atras -gt 0) {
      Aviso "O GitHub tem $atras alteracao(oes) que este computador nao tem. Juntando antes de enviar..."
      git merge --no-edit --allow-unrelated-histories origin/main
      if ($LASTEXITCODE -ne 0) {
        git merge --abort 2>$null
        Erro "Conflito ao juntar com o GitHub. Nada foi enviado e nada foi perdido."
        Write-Host "     Me envie um print desta tela para resolvermos juntos."
        exit 1
      }
      Ok "Alteracoes do GitHub juntadas."
    }
  }

  git push -u origin main
  if ($LASTEXITCODE -ne 0) { throw "Falha no git push (nada foi apagado; tente de novo)." }
  Ok "Codigo enviado: https://github.com/$($cfg.github)/$($cfg.repo)"

  # --- GitHub Pages (versao online) ---
  if ($Loja -and (Tem "gh")) {
    $vis = (gh repo view "$($cfg.github)/$($cfg.repo)" --json visibility --jq .visibility 2>$null)
    if ($vis -eq "PRIVATE") {
      Aviso "O GitHub Pages gratuito exige repositorio PUBLICO. O codigo nao tem dados de clientes nem senhas."
      $resp = Read-Host "Tornar o repositorio $($cfg.repo) publico agora? (S/N)"
      if ($resp -match '^[sS]') { gh repo edit "$($cfg.github)/$($cfg.repo)" --visibility public --accept-visibility-change-consequences | Out-Null }
    }
    gh api "repos/$($cfg.github)/$($cfg.repo)/pages" 2>$null | Out-Null
    if ($LASTEXITCODE -ne 0) {
      gh api -X POST "repos/$($cfg.github)/$($cfg.repo)/pages" -f "source[branch]=main" -f "source[path]=/docs" 2>$null | Out-Null
      if ($LASTEXITCODE -eq 0) { Ok "GitHub Pages ligado (pasta /docs)" } else { Aviso "Ligue o Pages em Settings > Pages: Deploy from a branch > main > /docs" }
    }
    $site = "https://$($cfg.github).github.io/$($cfg.repo)/"
    Write-Host ""; Write-Host "  Versao online: $site  (pode levar 1 a 2 minutos para atualizar)" -ForegroundColor Green
  }
}

Write-Host ""
Ok "Concluido. Codigo no GitHub de $($cfg.github); dados na conta $($cfg.contaGoogle)."
