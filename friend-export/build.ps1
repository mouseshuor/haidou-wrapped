$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$compiler=Join-Path $env:WINDIR 'Microsoft.NET/Framework64/v4.0.30319/csc.exe'
$options=@('/nologo','/codepage:65001','/utf8output','/platform:x64','/optimize+','/r:System.Windows.Forms.dll','/r:System.Drawing.dll','/r:System.Management.dll','/r:System.Web.Extensions.dll')
$src=@('Reader.cs','Extras.cs','Assets.cs','Sgp.cs','Squad.cs','FriendExport.cs')
& $compiler @options /out:FriendChecks.exe /main:FriendChecks Check.cs @src
if($LASTEXITCODE -ne 0){throw 'Test compilation failed'}
& ./FriendChecks.exe
if($LASTEXITCODE -ne 0){throw 'Offline tests failed'}
& $compiler @options /win32icon:diary.ico /win32manifest:Friends.manifest /target:winexe '/out:海斗手记-好友战绩导出.exe' /main:FriendWindow @src
if($LASTEXITCODE -ne 0){throw 'Program compilation failed'}
