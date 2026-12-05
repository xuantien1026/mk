# Run remote/run_job.jsx on one job folder in this PC's Illustrator, over COM — called
# by agent/agent.js. run_job.jsx reports through the folder (progress.json,
# result.json); this only says what went wrong before it could run, by exit code
# (agent.js turns them into messages, see BRIDGE_ERRORS):
#   0  run_job.jsx ran (its result.json says how it went)
#   3  Illustrator is not running: not started here, or COM would open a blank one
#   4  Illustrator is busy, e.g. a modal dialog is open
#   5  any other COM failure (message on stderr)
# Prints "version=<Illustrator version>" first. ASCII only: Windows PowerShell 5.1
# reads a .ps1 without a BOM in the ANSI code page.
param([Parameter(Mandatory = $true)][string]$JobDir, [Parameter(Mandatory = $true)][string]$Root)

if (-not (Get-Process -Name Illustrator -ErrorAction SilentlyContinue)) { exit 3 }

try {
    $ai = New-Object -ComObject Illustrator.Application
    Write-Output ("version=" + $ai.Version)
    $null = $ai.DoJavaScriptFile((Join-Path $Root 'remote\run_job.jsx'), @($JobDir, $Root))
    exit 0
} catch {
    $hr = $_.Exception.HResult
    # RPC_E_CALL_REJECTED, RPC_E_SERVERCALL_RETRYLATER
    if ($hr -eq -2147418111 -or $hr -eq -2147417846) { exit 4 }
    [Console]::Error.WriteLine($_.Exception.Message)
    exit 5
}
