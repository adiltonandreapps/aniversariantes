# ============================================================
#  publicar.ps1 - Aniversariantes Camara
#  Envia o codigo para o Google Apps Script (clasp) e para o GitHub.
#
#  Uso (na pasta do projeto):
#    powershell -ExecutionPolicy Bypass -File .\publicar.ps1
#    powershell -ExecutionPolicy Bypass -File .\publicar.ps1 -Mensagem "Ajusta cartao"
#    ... -SoAppsScript   (nao mexe no Git)
#    ... -SoGit          (nao envia para o Apps Script)
# ============================================================
param(
  [string]$Mensagem = "",
  [switch]$SoAppsScript,
  [switch]$SoGit,
  [string]$Repo = "aniversariantes-camara",
  [string]$Usuario = "adiltonandreapps"
)

$ErrorActionPreference = "Continue"   # erros tratados manualmente (compativel com PowerShell 5.1)
Set-Location -Path $PSScriptRoot
if (-not $Mensagem) { $Mensagem = "Atualizacao " + (Get-Date -Format "dd/MM/yyyy HH:mm") }

function Titulo($t) { Write-Host ""; Write-Host "==== $t ====" -ForegroundColor Cyan }
function Ok($t)     { Write-Host "[OK] $t" -ForegroundColor Green }
function Aviso($t)  { Write-Host "[!]  $t" -ForegroundColor Yellow }
function Tem($cmd)  { return [bool](Get-Command $cmd -ErrorAction SilentlyContinue) }
function SalvarSemBOM($caminho, $texto) {
  [IO.File]::WriteAllText((Join-Path $PSScriptRoot $caminho), $texto, (New-Object System.Text.UTF8Encoding($false)))
}

# ------------------------------------------------------------
#  1. GOOGLE APPS SCRIPT (clasp)
# ------------------------------------------------------------
if (-not $SoGit) {
  Titulo "Google Apps Script"

  if (-not (Tem "node")) {
    throw "Node.js nao encontrado. Instale em https://nodejs.org (versao LTS) e rode de novo."
  }
  if (-not (Tem "clasp")) {
    Aviso "Instalando o clasp (ferramenta do Google para Apps Script)..."
    npm install -g @google/clasp@2.4.2
  }

  $clasprc = Join-Path $env:USERPROFILE ".clasprc.json"
  if (-not (Test-Path $clasprc)) {
    Aviso "Primeiro acesso: antes de continuar, ative a 'API do Google Apps Script' em:"
    Write-Host "      https://script.google.com/home/usersettings"
    Read-Host "Pressione ENTER depois de ativar"
    clasp login
  }

  if (-not (Test-Path ".clasp.json")) {
    Write-Host "Abra a planilha > Extensoes > Apps Script > Configuracoes do projeto (engrenagem)"
    $sid = Read-Host "Cole aqui o 'ID do script'"
    SalvarSemBOM ".clasp.json" ("{`"scriptId`":`"" + $sid.Trim() + "`",`"rootDir`":`".`"}")
    Ok ".clasp.json criado"
  }

  # Lista dos arquivos enviados ao Apps Script (sempre atualizada)
  SalvarSemBOM ".claspignore" "**/**`n!Code.gs`n!Base916.gs`n!Index.html`n!Estilo.html`n!Script.html`n!appsscript.json`n"
  if (-not (Test-Path "Base916.gs")) { throw "Arquivo Base916.gs nao encontrado. Extraia o zip completo nesta pasta." }

  clasp push --force
  if ($LASTEXITCODE -ne 0) {
    Aviso "Se apareceu 'The caller does not have permission':"
    Write-Host "  1) Ative a API do Apps Script: https://script.google.com/home/usersettings (aguarde 2-5 min)"
    Write-Host "  2) Confira a conta logada: clasp show-authorized-user"
    Write-Host "     Conta errada? clasp logout ; clasp login  (use a conta dona da planilha)"
    throw "Falha no clasp push."
  }
  Ok "Codigo enviado ao Apps Script"

  # ---- Publica o App da Web automaticamente (o link continua o mesmo) ----
  $arqDeploy = ".deploy-id"
  $did = ""
  if (Test-Path $arqDeploy) { $did = (Get-Content $arqDeploy -Raw).Trim() }
  # O ID da implantacao sempre comeca com "AKfy". Outro valor (ex.: ID do script) e descartado.
  if ($did -and $did -notmatch '^AKfy[\w-]+$') {
    Aviso "O arquivo .deploy-id tinha um ID invalido ($did). Vou procurar o correto."
    $did = ""
  }

  if (-not $did) {
    # Procura a implantacao existente (a de maior versao, ignorando @HEAD)
    $lista = (clasp deployments 2>&1 | Out-String)
    $achadas = [regex]::Matches($lista, '-\s+(AKfy[\w-]+)\s+@(\d+)') |
      ForEach-Object { [pscustomobject]@{ Id = $_.Groups[1].Value; Versao = [int]$_.Groups[2].Value } } |
      Sort-Object Versao -Descending
    if ($achadas) {
      $did = $achadas[0].Id
      Ok "Implantacao encontrada: $did"
    } else {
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
      Write-Host ""
      Write-Host "  Link do app: $url" -ForegroundColor Green
      Write-Host ""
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
#  2. GITHUB
# ------------------------------------------------------------
if (-not $SoAppsScript) {
  Titulo "GitHub"
  if (-not (Tem "git")) { throw "Git nao encontrado. Instale em https://git-scm.com/download/win" }

  if (-not (Test-Path ".gitignore")) {
    SalvarSemBOM ".gitignore" ".clasp.json`n.deploy-id`n*.zip`nnode_modules/`n"
  }

  if (-not (Test-Path ".git")) {
    git init -b main | Out-Null
    Ok "Repositorio Git criado"
  }

  if (-not (git config user.email)) {
    $email = Read-Host "Seu e-mail para os commits (ex.: adiltonandre@gmail.com)"
    $nome  = Read-Host "Seu nome para os commits"
    git config user.email $email
    git config user.name  $nome
  }

  git add -A
  git diff --cached --quiet
  if ($LASTEXITCODE -ne 0) {
    git commit -m $Mensagem | Out-Null
    Ok "Commit: $Mensagem"
  } else {
    Aviso "Nada novo para commitar."
  }

  $remoto = git remote 2>$null
  if (-not $remoto) {
    if (Tem "gh") {
      gh auth status 2>$null | Out-Null
      if ($LASTEXITCODE -ne 0) { gh auth login }
      gh repo create "$Usuario/$Repo" --private --source . --remote origin --push
      if ($LASTEXITCODE -ne 0) { throw "Falha ao criar o repositorio no GitHub." }
      Ok "Repositorio criado e enviado: https://github.com/$Usuario/$Repo"
    } else {
      Aviso "GitHub CLI (gh) nao encontrado. Crie o repositorio vazio em https://github.com/new"
      Write-Host "      Nome sugerido: $Repo (privado, sem README)"
      $url = Read-Host "Cole a URL do repositorio (ex.: https://github.com/$Usuario/$Repo.git)"
      git remote add origin $url.Trim()
      git push -u origin main
      if ($LASTEXITCODE -ne 0) { throw "Falha no git push." }
      Ok "Enviado para o GitHub"
    }
  } else {
    git push
    if ($LASTEXITCODE -ne 0) { throw "Falha no git push." }
    Ok "Enviado para o GitHub"
  }
}

Write-Host ""
Ok "Concluido."
