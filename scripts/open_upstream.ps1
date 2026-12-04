param([switch]$NoOpen)
$ErrorActionPreference = 'Stop'
$workspaceRoot = Split-Path -Parent $PSScriptRoot
$workspaceUrl = 'http://127.0.0.1:5188'
$ready = $false
try {
    $response = Invoke-RestMethod -Uri ($workspaceUrl + '/health') -TimeoutSec 2
    $ready = $response.app -eq 'luz-upstream-workspace'
} catch {}
if (-not $ready) {
    $nodePath = (Get-Command node).Source
    $serverPath = Join-Path $PSScriptRoot 'serve_upstream.mjs'
    Start-Process -FilePath $nodePath -ArgumentList @('"' + $serverPath + '"') -WorkingDirectory $workspaceRoot -WindowStyle Hidden
    for ($attempt = 0; $attempt -lt 20; $attempt++) {
        Start-Sleep -Milliseconds 200
        try {
            $response = Invoke-RestMethod -Uri ($workspaceUrl + '/health') -TimeoutSec 1
            if ($response.app -eq 'luz-upstream-workspace') { $ready = $true; break }
        } catch {}
    }
}
if (-not $ready) { throw 'Workspace failed to start. Check whether port 5188 is available.' }
if (-not $NoOpen) { Start-Process $workspaceUrl }
