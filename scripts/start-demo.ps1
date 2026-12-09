param([int]$ApiPort = 3100, [int]$UiPort = 7860, [switch]$NoBrowser)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$projectRoot = Split-Path $PSScriptRoot -Parent
Set-Location -LiteralPath $projectRoot
New-Item -ItemType Directory -Force work | Out-Null
$nodePath = (Get-Command node).Source
function Invoke-SetupProcess([string]$Executable, [string[]]$Arguments, [string]$LogName) {
    $setup = Start-Process -FilePath $Executable -ArgumentList $Arguments -WorkingDirectory $projectRoot -WindowStyle Hidden -Wait -PassThru -RedirectStandardOutput "work/$LogName.log" -RedirectStandardError "work/$LogName-error.log"
    if ($setup.ExitCode -ne 0) { throw "Setup failed. See work/$LogName.log and work/$LogName-error.log" }
}
if (-not (Test-Path -LiteralPath '.env.local')) {
    Copy-Item -LiteralPath '.env.example' -Destination '.env.local'
    Write-Host 'Created .env.local. Fill in model and embedding API settings; no Supabase is needed in local mode.'
}
# Synchronize even when interpreters exist: an interrupted install is recoverable.
Invoke-SetupProcess $nodePath @('.yarn/releases/yarn-3.5.1.cjs', 'install', '--immutable') 'node-install'
$uvCommand = Get-Command uv -ErrorAction SilentlyContinue
if (-not (Test-Path -LiteralPath '.venv/Scripts/python.exe')) {
    if ($uvCommand) {
        Invoke-SetupProcess $uvCommand.Source @('venv', '--python', '3.12', '.venv') 'python-venv'
    } else {
        Invoke-SetupProcess (Get-Command py).Source @('-3.12', '-m', 'venv', '.venv') 'python-venv'
    }
}
$pythonPath = Join-Path $projectRoot '.venv/Scripts/python.exe'
if ($uvCommand) {
    Invoke-SetupProcess $uvCommand.Source @('pip', 'install', '--python', '.venv/Scripts/python.exe', '-r', 'gradio_app/requirements.txt') 'python-install'
} else {
    Invoke-SetupProcess $pythonPath @('-m', 'ensurepip', '--upgrade') 'python-pip'
    Invoke-SetupProcess $pythonPath @('-m', 'pip', 'install', '-r', 'gradio_app/requirements.txt') 'python-install'
}
foreach ($port in @($ApiPort, $UiPort)) {
    if (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue) { throw "Port $port is already occupied. Close the existing launcher or specify other ports." }
}
$env:KNOWLEDGE_API_URL = "http://127.0.0.1:$ApiPort"
$env:GRADIO_SERVER_PORT = "$UiPort"
$env:GRADIO_ANALYTICS_ENABLED = 'False'
$env:NODE_USE_ENV_PROXY = '1'
$env:NO_PROXY = '127.0.0.1,localhost,::1'
$backend = $null
$frontend = $null
try {
    $backend = Start-Process -FilePath $nodePath -ArgumentList @('node_modules/next/dist/bin/next', 'dev', '--hostname', '127.0.0.1', '--port', "$ApiPort") -WorkingDirectory $projectRoot -WindowStyle Hidden -PassThru -RedirectStandardOutput 'work/backend.log' -RedirectStandardError 'work/backend-error.log'
    $ready = $false
    for ($attempt = 0; $attempt -lt 90; $attempt++) {
        if ($backend.HasExited) { throw 'Backend exited. See work/backend-error.log' }
        try { $null = Invoke-RestMethod "$env:KNOWLEDGE_API_URL/api/knowledge/status" -TimeoutSec 2; $ready = $true; break } catch { Start-Sleep -Seconds 1 }
    }
    if (-not $ready) { throw 'Backend startup timed out. See work/backend.log' }
    $frontend = Start-Process -FilePath $pythonPath -ArgumentList @('-u', 'gradio_app/app.py') -WorkingDirectory $projectRoot -WindowStyle Hidden -PassThru -RedirectStandardOutput 'work/gradio.log' -RedirectStandardError 'work/gradio-error.log'
    $uiUrl = "http://127.0.0.1:$UiPort"
    $ready = $false
    for ($attempt = 0; $attempt -lt 60; $attempt++) {
        if ($frontend.HasExited) { throw 'Gradio exited. See work/gradio-error.log' }
        try { $null = Invoke-WebRequest $uiUrl -UseBasicParsing -TimeoutSec 2; $ready = $true; break } catch { Start-Sleep -Seconds 1 }
    }
    if (-not $ready) { throw 'UI startup timed out. See work/gradio-error.log' }
    if (-not $NoBrowser) { Start-Process $uiUrl }
    Write-Host "Knowledge assistant: $uiUrl"
    Write-Host 'Keep this window open. Press Enter to stop both services.'
    Read-Host | Out-Null
} finally {
    foreach ($child in @($frontend, $backend)) {
        if ($child -and -not $child.HasExited) {
            # Next dev may spawn a worker; terminate only this launcher's process tree.
            & taskkill.exe /PID $child.Id /T /F *> $null
        }
    }
}
