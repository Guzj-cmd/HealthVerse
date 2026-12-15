$ErrorActionPreference='Stop'
$base=Join-Path $env:LOCALAPPDATA 'Programs\HealthVerse'
if((Resolve-Path -LiteralPath $PSScriptRoot).Path -ne $base){throw '安装路径不匹配'}
if(Get-Process HealthVerse -ErrorAction SilentlyContinue | Where-Object Path -eq "$base\HealthVerse.exe"){throw '请先从托盘退出 HealthVerse'}
$shell=New-Object -ComObject WScript.Shell
foreach($folder in @([Environment]::GetFolderPath('Desktop'),[Environment]::GetFolderPath('Programs'))){
  $path=Join-Path $folder 'HealthVerse.lnk'
  if((Test-Path -LiteralPath $path) -and ($shell.CreateShortcut($path).TargetPath -eq "$base\HealthVerse.exe")){Remove-Item -LiteralPath $path}
}
Remove-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run' -Name HealthVerse -ErrorAction SilentlyContinue
Remove-Item -LiteralPath 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\HealthVerse'
Set-Location $env:TEMP
Remove-Item -LiteralPath $base -Recurse -Force
