$ErrorActionPreference = 'Stop'
try { $health = Invoke-RestMethod 'http://127.0.0.1:8796/health' -TimeoutSec 2; Write-Output $health; exit 0 } catch {}
$voicePython = 'D:/CodexData/HealthVerse/fairy-tts-env/Scripts/python.exe'
$voiceScript = Join-Path $PSScriptRoot 'fairy_voice_server.py'
$voiceLogs = 'D:/CodexData/HealthVerse/fairy-voice-cache'
New-Item -ItemType Directory -Force -Path $voiceLogs | Out-Null
Start-Process -FilePath $voicePython -ArgumentList @('-u',('"'+$voiceScript+'"')) -WindowStyle Hidden -RedirectStandardOutput (Join-Path $voiceLogs 'server.log') -RedirectStandardError (Join-Path $voiceLogs 'errors.log')
Write-Output '本机童声服务正在载入模型。地址 127.0.0.1:8796，缓存位于 D 盘。'
