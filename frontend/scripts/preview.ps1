$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$distDir = Join-Path $root 'dist'
$serverScript = Join-Path $PSScriptRoot 'serve.mjs'

function Get-FreePort {
  param(
    [int]$StartPort = 4173,
    [int]$EndPort = 4199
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

if (-not (Test-Path $distDir)) {
  throw "Build output not found. Run npm run build first."
}

if (-not $env:PORT) {
  $env:PORT = Get-FreePort
}

node $serverScript
