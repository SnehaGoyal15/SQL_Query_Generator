$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$outDir = Join-Path $root 'dev'
$esbuild = Join-Path $root 'node_modules\@esbuild\win32-x64\esbuild.exe'
$entry = Join-Path $root 'src\main.jsx'
$template = Join-Path $root 'index.html'
$outputHtml = Join-Path $outDir 'index.html'

function Get-FreePort {
  param(
    [int]$StartPort = 5173,
    [int]$EndPort = 5199
  )

  $activePorts = [System.Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners() |
    ForEach-Object { $_.Port }

  for ($port = $StartPort; $port -le $EndPort; $port++) {
    if ($activePorts -notcontains $port) {
      return $port
    }
  }

  throw "No free port found between $StartPort and $EndPort."
}

if (-not (Test-Path $esbuild)) {
  throw "esbuild binary not found at $esbuild"
}

$servePort = if ($env:PORT) { [int]$env:PORT } else { Get-FreePort }

New-Item -ItemType Directory -Force -Path $outDir | Out-Null
Copy-Item -LiteralPath $template -Destination $outputHtml -Force

Write-Host "Starting dev server at http://127.0.0.1:$servePort"

& $esbuild $entry `
  --bundle `
  --format=esm `
  --platform=browser `
  --jsx=automatic `
  --jsx-dev `
  --entry-names=app `
  --outdir=$outDir `
  --servedir=$outDir `
  --serve=127.0.0.1:$servePort `
  --serve-fallback=index.html `
  --watch=forever
