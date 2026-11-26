param(
  [Parameter(ValueFromRemainingArguments = $true)]
  [string[]]$InstallerArgs
)

$ErrorActionPreference = 'Stop'

$Repo = if ($env:AG_CODEX_REPO) { $env:AG_CODEX_REPO } else { 'Tangchen2016/antigravity-codex-theme' }
$Ref = if ($env:AG_CODEX_REF) { $env:AG_CODEX_REF } else { 'main' }

$FinalArgs = @()
if ($InstallerArgs -and $InstallerArgs.Count -gt 0) {
  $FinalArgs = $InstallerArgs
} elseif ($env:AG_CODEX_ARGS) {
  $FinalArgs = ($env:AG_CODEX_ARGS -split '\s+') | Where-Object { $_ -ne '' }
}

$NodeCmd = Get-Command node -ErrorAction SilentlyContinue
if (-not $NodeCmd) {
  Write-Error "需要 Node.js >= 22.13.0，当前未找到 node。可通过 winget install OpenJS.NodeJS.LTS 或 https://nodejs.org/ 安装。"
  exit 1
}

$NodeVer = (& node -p "process.versions.node").Trim()
& node -e "const [maj, min] = process.versions.node.split('.').map(Number); process.exit(maj > 22 || (maj === 22 && min >= 13) ? 0 : 1)"
if ($LASTEXITCODE -ne 0) {
  Write-Error "需要 Node.js >= 22.13.0，当前版本为 $NodeVer。请升级 Node.js 后重试。"
  exit 1
}

$InstalledCli = Join-Path $HOME '.gemini\antigravity\codex-theme\install.mjs'
$FirstArg = if ($FinalArgs.Count -gt 0) { $FinalArgs[0] } else { '' }
if ($FirstArg -in @('uninstall', 'rollback', 'doctor', 'verify', 'relaunch', 'update') -and (Test-Path $InstalledCli)) {
  & node --disable-warning=ExperimentalWarning $InstalledCli @FinalArgs
  exit $LASTEXITCODE
}

$TempDir = Join-Path ([System.IO.Path]::GetTempPath()) ("ag-codex-theme-" + [System.Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $TempDir -Force | Out-Null

try {
  Write-Host "正在获取 $Repo ($Ref)..."
  $SourceDir = $TempDir
  $Downloaded = $false

  $GitCmd = Get-Command git -ErrorAction SilentlyContinue
  if ($GitCmd) {
    try {
      & git clone --depth=1 --filter=blob:none --sparse --branch $Ref "https://github.com/$Repo.git" $TempDir 2>$null | Out-Null
      if ($LASTEXITCODE -eq 0) {
        & git -C $TempDir sparse-checkout set core user 2>$null | Out-Null
        if ($LASTEXITCODE -eq 0 -and (Test-Path (Join-Path $TempDir 'install.mjs'))) {
          $Downloaded = $true
        }
      }
    } catch {
      $Downloaded = $false
    }
  }

  if (-not $Downloaded) {
    if (Test-Path $TempDir) { Remove-Item -Path $TempDir -Recurse -Force }
    New-Item -ItemType Directory -Path $TempDir -Force | Out-Null
    $ZipPath = Join-Path $TempDir 'repo.zip'
    $ExtractDir = Join-Path $TempDir 'src'
    Invoke-WebRequest -Uri "https://codeload.github.com/$Repo/zip/$Ref" -OutFile $ZipPath -UseBasicParsing
    Expand-Archive -Path $ZipPath -DestinationPath $ExtractDir -Force
    $InnerDir = Get-ChildItem -Path $ExtractDir -Directory | Select-Object -First 1
    $SourceDir = if ($InnerDir) { $InnerDir.FullName } else { $ExtractDir }
  }

  & node --disable-warning=ExperimentalWarning (Join-Path $SourceDir 'install.mjs') @FinalArgs
  exit $LASTEXITCODE
} finally {
  if (Test-Path $TempDir) {
    Remove-Item -Path $TempDir -Recurse -Force -ErrorAction SilentlyContinue
  }
}
