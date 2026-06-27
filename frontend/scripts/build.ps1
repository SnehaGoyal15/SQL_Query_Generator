$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$outDir = Join-Path $root 'dist'
$esbuild = Join-Path $root 'node_modules\@esbuild\win32-x64\esbuild.exe'
$entry = Join-Path $root 'src\main.jsx'
$template = Join-Path $root 'index.html'
$outputHtml = Join-Path $outDir 'index.html'

if (-not (Test-Path $esbuild)) {
  throw "esbuild binary not found at $esbuild"
}

New-Item -ItemType Directory -Force -Path $outDir | Out-Null
Copy-Item -LiteralPath $template -Destination $outputHtml -Force

& $esbuild $entry `
  --bundle `
  --format=esm `
  --platform=browser `
  --jsx=automatic `
  --entry-names=app `
  --outdir=$outDir `
  --allow-overwrite
