# Copia il file dei ritardi dal repo (aggiornato ogni mattina da GitHub Actions) nella cartella Drive.
# Lo lancia ogni giorno l'attività pianificata «Bus CG4 - copia ritardi» (scripts/installa-attivita.ps1).
$ErrorActionPreference = 'Continue'
$repo = Split-Path $PSScriptRoot -Parent
$dest = 'H:\Il mio Drive\cc\bus-cg4'
$logDir = Join-Path $env:LOCALAPPDATA 'bus-cg4'
New-Item -ItemType Directory -Force $logDir | Out-Null
$log = Join-Path $logDir 'copia.log'
function Scrivi($m) { "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] $m" | Add-Content $log -Encoding utf8 }

Scrivi '=== copia ritardi ==='
$out = & git -C $repo pull --ff-only 2>&1
if ($LASTEXITCODE -ne 0) { Scrivi "git pull fallito ($LASTEXITCODE): copio l'ultima versione locale. $out" } else { Scrivi "git pull ok" }
try {
  New-Item -ItemType Directory -Force $dest | Out-Null
  Copy-Item (Join-Path $repo 'ritardi-cg4.csv') (Join-Path $dest 'ritardi-cg4.csv') -Force -ErrorAction Stop
  Scrivi "copiato in $dest\ritardi-cg4.csv"
  # Copia anche i documenti di progetto, che non stanno su GitHub (contengono dati personali)
  Copy-Item (Join-Path $repo 'docs') $dest -Recurse -Force -ErrorAction Stop
  Scrivi 'documenti copiati'
} catch {
  Scrivi "copia fallita: $_"
  exit 1
}
