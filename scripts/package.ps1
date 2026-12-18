<#
.SYNOPSIS
  Builds the store upload: dist/translator-for-extensiv-wms-<version>.zip, with manifest.json at the root.
  Upload the same zip to the Chrome Web Store and Microsoft Edge Partner Center.

  Works in Windows PowerShell 5.1 and PowerShell 7. Zip entry names use forward slashes,
  which the stores expect (Compress-Archive in 5.1 writes backslashes).
#>
[CmdletBinding()]
param()
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem
$repo = (Resolve-Path (Join-Path (Split-Path -Parent $MyInvocation.MyCommand.Path) '..')).Path
$src = Join-Path $repo 'extension'
$version = (Get-Content -Raw (Join-Path $src 'manifest.json') | ConvertFrom-Json).version
$dist = Join-Path $repo 'dist'
New-Item -ItemType Directory -Force $dist | Out-Null
$out = Join-Path $dist "translator-for-extensiv-wms-$version.zip"
if (Test-Path $out) { throw "$out already exists. Raise the version in manifest.json, or delete the old zip." }

$files = Get-ChildItem -Path $src -Recurse -File
$blocked = $files | Where-Object { $_.Extension -in '.pem', '.key', '.crx', '.zip' -or $_.Name -like '.*' }
if ($blocked) { throw "Refusing to package: $($blocked.Name -join ', ')" }

$zip = [System.IO.Compression.ZipFile]::Open($out, [System.IO.Compression.ZipArchiveMode]::Create)
try {
  foreach ($f in $files) {
    $name = $f.FullName.Substring($src.Length).TrimStart('\', '/').Replace('\', '/')
    [void][System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $f.FullName, $name,
      [System.IO.Compression.CompressionLevel]::Optimal)
  }
} finally { $zip.Dispose() }

$hash = (Get-FileHash $out -Algorithm SHA256).Hash.ToLower()
Write-Host "Built $out ($($files.Count) files, version $version)"
Write-Host "SHA-256 $hash"
