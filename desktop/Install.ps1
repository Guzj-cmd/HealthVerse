param(
    [string]$Tomcat='D:\apache-tomcat-9.0.115\apache-tomcat-9.0.115',
    [string]$JavaHome='D:\Java',
    [switch]$AssetsOnly,
    [string]$PortableDir
)
$ErrorActionPreference='Stop'
$repo=Split-Path $PSScriptRoot
$base=Join-Path $env:LOCALAPPDATA 'Programs\HealthVerse'
if($PortableDir){
    if($AssetsOnly -or (Test-Path -LiteralPath $PortableDir)){throw '请指定新的便携版输出目录，勿与 AssetsOnly 混用'}
    $base=[IO.Path]::GetFullPath($PortableDir)
}
$web=Join-Path $base 'web'
$sdk=Join-Path $env:LOCALAPPDATA 'HealthVerseBuild\webview2'
$exe=Join-Path $base 'HealthVerse.exe'
if(Get-Process HealthVerse -ErrorAction SilentlyContinue | Where-Object Path -eq $exe){throw '请先从托盘退出 HealthVerse'}
if(!(Test-Path "$JavaHome\bin\java.exe")){throw '需要本机 Java 8 JDK'}
if(!(Test-Path "$Tomcat\lib\catalina.jar")){throw '请指定 Tomcat 9 目录'}
New-Item -ItemType Directory -Force -Path $base,$web,"$base\lib","$base\service","$web\WEB-INF\lib","$web\WEB-INF\classes" | Out-Null
& robocopy "$repo\src\main\webapp" $web /E /XF *.local.properties .env* /NFL /NDL /NJH /NJS /NP | Out-Null
if($LASTEXITCODE -ge 8){throw '复制工作台失败'}
$demo=Join-Path $env:LOCALAPPDATA 'HealthVerse\Desktop\healthverse-demo'
if(!$PortableDir -and (Test-Path "$Tomcat\healthverse-demo\workspace.mp4")){
    New-Item -ItemType Directory -Force -Path $demo |Out-Null
    Copy-Item "$Tomcat\healthverse-demo\workspace.mp4","$Tomcat\healthverse-demo\Charades-license.txt" $demo
}
if($AssetsOnly){return}
if(!(Test-Path "$sdk.zip")){
    New-Item -ItemType Directory -Force -Path $sdk|Out-Null
    curl.exe -fsSL 'https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/1.0.4370.26/microsoft.web.webview2.1.0.4370.26.nupkg' -o "$sdk.zip"
}
if((Get-FileHash "$sdk.zip").Hash -ne '1C0DACAC84B70109B3FD42F90C53A0BA942ABC3A87590D7A4E0CCD86E4A06CF4'){throw 'WebView2 SDK 校验失败'}
if(!(Test-Path "$sdk\lib\net462\Microsoft.Web.WebView2.Core.dll")){Expand-Archive "$sdk.zip" -DestinationPath $sdk -Force}
Copy-Item "$sdk\lib\net462\Microsoft.Web.WebView2.Core.dll","$sdk\lib\net462\Microsoft.Web.WebView2.WinForms.dll","$sdk\runtimes\win-x64\native\WebView2Loader.dll" $base
Copy-Item "$sdk\LICENSE.txt" "$base\WebView2-License.txt"
Copy-Item "$sdk\NOTICE.txt" "$base\WebView2-Notice.txt"
Copy-Item "$Tomcat\lib\*.jar" "$base\lib" -Exclude 'mysql*'
Copy-Item "$Tomcat\bin\tomcat-juli.jar" "$base\lib"
Copy-Item "$Tomcat\LICENSE","$Tomcat\NOTICE" $base
Copy-Item "$repo\target\HealthVerse_Submission\WEB-INF\lib\gson-*.jar","$repo\target\HealthVerse_Submission\WEB-INF\lib\error_prone_annotations-*.jar" "$web\WEB-INF\lib"
$files=Get-ChildItem "$repo\src\main\java" -Recurse -Filter *.java | Select-Object -ExpandProperty FullName
& "$JavaHome\bin\javac.exe" -encoding UTF-8 -cp "$base\lib\*;$web\WEB-INF\lib\*" -d "$web\WEB-INF\classes" $files
if($LASTEXITCODE){throw '应用服务编译失败'}
& "$JavaHome\bin\javac.exe" -encoding UTF-8 -cp "$base\lib\*" -d "$base\service" "$PSScriptRoot\LocalServer.java"
if($LASTEXITCODE){throw '本地服务编译失败'}
if(!$PortableDir){
    Set-Content "$base\java-home.txt" $JavaHome -Encoding utf8
    Copy-Item "$PSScriptRoot\Uninstall.ps1" $base
}
Copy-Item "$PSScriptRoot\bridge.js","$PSScriptRoot\HealthVerse.ico" $base
$csc="$env:windir\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
& $csc /nologo /target:winexe /platform:x64 /optimize+ /codepage:65001 /out:$exe /win32icon:"$base\HealthVerse.ico" /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:System.Web.Extensions.dll /r:"$base\Microsoft.Web.WebView2.Core.dll" /r:"$base\Microsoft.Web.WebView2.WinForms.dll" "$PSScriptRoot\Desktop.cs"
if($LASTEXITCODE){throw '桌面程序编译失败'}
Copy-Item "$base\HealthVerse.ico" "$base\Pulse.ico" -Force
if($PortableDir){
    # A portable release must never register itself or use this computer's Java path.
    $jre=Join-Path $env:LOCALAPPDATA 'HealthVerseBuild\OpenJDK8U-jre_x64_windows_hotspot_8u514b01.zip'
    $url='https://github.com/adoptium/temurin8-binaries/releases/download/jdk8u514-b01/OpenJDK8U-jre_x64_windows_hotspot_8u514b01.zip'
    if(!(Test-Path -LiteralPath $jre)){curl.exe -fsSL $url -o $jre}
    if((Get-FileHash -LiteralPath $jre).Hash -ne '24c1162da5716dc261a57544a9a97ab302f5b3bd425ebea68769a39a29af3efe'){throw 'Temurin 校验失败'}
    Expand-Archive -LiteralPath $jre -DestinationPath $base
    Rename-Item -LiteralPath "$base\jdk8u514-b01-jre" -NewName runtime
    Copy-Item -LiteralPath "$PSScriptRoot\Portable.txt" -Destination "$base\README.txt"
    Write-Output $exe
    return
}
$shell=New-Object -ComObject WScript.Shell
foreach($folder in @([Environment]::GetFolderPath('Desktop'),[Environment]::GetFolderPath('Programs'))){
    $link=$shell.CreateShortcut((Join-Path $folder 'HealthVerse.lnk'))
    $link.TargetPath=$exe
    $link.WorkingDirectory=$base
    $link.IconLocation="$base\Pulse.ico,0"
    $link.Description='HealthVerse 坐姿助手'
    $link.Save()
}
$key='HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\HealthVerse'
New-Item $key -Force |Out-Null
Set-ItemProperty $key DisplayName 'HealthVerse'
Set-ItemProperty $key DisplayVersion '1.0.0'
Set-ItemProperty $key DisplayIcon $exe
Set-ItemProperty $key InstallLocation $base
Set-ItemProperty $key UninstallString ('powershell.exe -NoProfile -ExecutionPolicy Bypass -File "'+$base+'\Uninstall.ps1"')
Write-Output $exe
