param(
    [string]$ModelDir = 'D:/CodexData/HealthVerse/runtime-models/depth-anything-v2-small',
    [string]$DecoderLib = 'D:/CodexData/HealthVerse/runtime-models/depth-python',
    [string]$JobsDir = 'D:/CodexData/HealthVerse/depth-jobs',
    [string]$ExampleVideo
)
$ErrorActionPreference = 'Stop'
$env:MKL_THREADING_LAYER = 'SEQUENTIAL'
$env:HF_HUB_OFFLINE = '1'
if (Test-Path -LiteralPath $DecoderLib) {
    $env:PYTHONPATH = if ($env:PYTHONPATH) { "$DecoderLib;$env:PYTHONPATH" } else { $DecoderLib }
}
if (-not $ExampleVideo -and $env:CATALINA_HOME) {
    $candidate = Join-Path $env:CATALINA_HOME 'healthverse-demo/workspace.mp4'
    if (Test-Path -LiteralPath $candidate) { $ExampleVideo = $candidate }
}
$arguments = @((Join-Path $PSScriptRoot 'depth_server.py'), '--model-dir', $ModelDir, '--jobs-dir', $JobsDir)
if ($ExampleVideo) { $arguments += @('--example-video', $ExampleVideo) }
& python -u @arguments
exit $LASTEXITCODE