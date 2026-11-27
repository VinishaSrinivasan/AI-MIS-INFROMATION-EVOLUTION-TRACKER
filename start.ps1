$rootDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$subDir = Join-Path $rootDir "AI-MISINFORMATION-TRACKER"
Set-Location $subDir
& .\start.ps1
