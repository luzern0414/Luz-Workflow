$ErrorActionPreference = 'Stop'
$workspaceRoot = Split-Path -Parent $PSScriptRoot
$address = 'http://127.0.0.1:5192'
$ready = $false
try {
    $health = Invoke-RestMethod -Uri "$address/health" -TimeoutSec 2
    if ($health.app -ne 'luz-standalone-chinese') { throw 'Port 5192 is used by another application.' }
    $ready = $true
} catch {
    if (Get-NetTCPConnection -LocalPort 5192 -State Listen -ErrorAction SilentlyContinue) {
        throw 'Port 5192 is in use. The other process was left unchanged.'
    }
}
if (-not $ready) {
    $serverFile = Join-Path $PSScriptRoot 'serve_standalone.mjs'
    Start-Process -FilePath (Get-Command node).Source -ArgumentList ('"' + $serverFile + '"') -WorkingDirectory $workspaceRoot -WindowStyle Hidden
    for ($attempt = 0; $attempt -lt 30; $attempt++) {
        Start-Sleep -Milliseconds 200
        try { $ready = (Invoke-RestMethod -Uri "$address/health" -TimeoutSec 1).app -eq 'luz-standalone-chinese' } catch {}
        if ($ready) { break }
    }
    if (-not $ready) { throw 'The local HTML preview did not start.' }
}
Start-Process $address
