param([ValidateSet('api', 'worker', 'setup', 'test')][string]$Task = 'api')
$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
Push-Location -LiteralPath $projectRoot
try {
    $projectPython = Join-Path $projectRoot '.venv/Scripts/python.exe'
    if (-not (Test-Path -LiteralPath $projectPython)) {
        throw 'Run uv sync --frozen first to create the local Python environment.'
    }
    switch ($Task) {
        'setup' { & $projectPython -m scripts.setup_local }
        'api' { & $projectPython -m uvicorn app.main:create_app --factory --no-proxy-headers --reload }
        'worker' { & $projectPython -m app.worker }
        'test' {
            $testRun = Join-Path 'data' ('pytest-' + [guid]::NewGuid().ToString('N'))
            & $projectPython -m pytest --basetemp=$testRun
        }
    }
    if ($LASTEXITCODE -ne 0) { throw "Task failed with exit code $LASTEXITCODE" }
} finally { Pop-Location }
