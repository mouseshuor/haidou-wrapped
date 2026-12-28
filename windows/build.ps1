param([string]$PersonalFolder = '', [string]$SdkFolder = '', [switch]$CheckBuild, [switch]$TestBuild)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
$public = Join-Path $root 'outputs'
$version = '1.0.4443.33'
$expected = 'A570CB0767DB31C525040C4F889AA32CEDBD71FF92D5FC2E0E98B85F9530D44B'
if (-not $SdkFolder) { $SdkFolder = Join-Path $public 'WebView2' }
if (-not (Test-Path -LiteralPath $SdkFolder)) { New-Item -ItemType Directory -Path $SdkFolder | Out-Null }
$SdkFolder = (Resolve-Path -LiteralPath $SdkFolder).Path
$package = Join-Path $SdkFolder "nuget-$version.zip"
if (-not (Test-Path -LiteralPath $package)) {
    Invoke-WebRequest -Uri "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$version/microsoft.web.webview2.$version.nupkg" -OutFile $package -TimeoutSec 150
}
if ((Get-FileHash -LiteralPath $package -Algorithm SHA256).Hash -ne $expected) { throw 'Unexpected Microsoft.Web.WebView2 package.' }
$libs = Join-Path $SdkFolder $version
Expand-Archive -LiteralPath $package -DestinationPath $libs -Force
$core = Join-Path $libs 'lib/net462/Microsoft.Web.WebView2.Core.dll'
$forms = Join-Path $libs 'lib/net462/Microsoft.Web.WebView2.WinForms.dll'
$loader = Join-Path $libs 'runtimes/win-x64/native/WebView2Loader.dll'
$license = Join-Path $libs 'LICENSE.txt'
$notice = Join-Path $libs 'NOTICE.txt'
$arguments = @((Join-Path $root 'scripts/build-guest.mjs'), 'windows')
$target = $public
if ($PersonalFolder) {
    $target = (Resolve-Path -LiteralPath $PersonalFolder).Path
    $arguments += @('--personal', $target)
}
& node @arguments
if ($LASTEXITCODE -ne 0) { throw 'Unable to prepare the live application.' }
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$assets = Join-Path $target 'guest/windows'
$archive = Join-Path $target 'guest/windows-resources.zip'
$stream = [System.IO.File]::Open($archive,[System.IO.FileMode]::Create,[System.IO.FileAccess]::Write)
try {
    $zip = [System.IO.Compression.ZipArchive]::new($stream,[System.IO.Compression.ZipArchiveMode]::Create)
    try {
        foreach($file in (Get-ChildItem -LiteralPath $assets -File)){
            if($file.Name -notmatch '^(index\.html|[A-Za-z0-9_-]+\.woff2|s\d+-[01]\.txt|recap\.txt|public-report\.js|LICENSE\.txt|(digits|font)-license\.txt)$'){throw 'Unexpected file in live assets.'}
            [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,$file.FullName,$file.Name,[IO.Compression.CompressionLevel]::Fastest) | Out-Null
        }
    } finally { $zip.Dispose() }
} finally { $stream.Dispose() }
$exe = if ($PersonalFolder) { Join-Path $target 'Haidou-ID.exe' } else { Join-Path $target 'Haidou-Wrapped.exe' }
if ($CheckBuild) { $exe=Join-Path $target 'Haidou-Check.exe' }
if ($TestBuild) { $exe=Join-Path $target 'Haidou-Live.exe' }
$csc = Join-Path $env:WINDIR 'Microsoft.NET/Framework64/v4.0.30319/csc.exe'
$flags = @('/utf8output','/nologo','/codepage:65001','/optimize+','/platform:x64','/target:winexe',
    '/r:System.Drawing.dll','/r:System.Windows.Forms.dll','/r:System.Web.Extensions.dll',
    '/r:System.IO.Compression.dll','/r:System.IO.Compression.FileSystem.dll',
    "/r:$core","/r:$forms","/resource:$core,Microsoft.Web.WebView2.Core.dll",
    "/resource:$forms,Microsoft.Web.WebView2.WinForms.dll","/resource:$loader,WebView2Loader.dll",
    "/resource:$license,LICENSE-WebView2.txt","/resource:$notice,NOTICE-WebView2.txt",
    "/resource:$archive,portal.zip",("/win32icon:" + (Join-Path $root "source/v2/diary.ico")),"/out:$exe",
    (Join-Path $PSScriptRoot 'LiveForm.cs'),(Join-Path $PSScriptRoot 'Program.cs'))
& $csc @flags
if ($LASTEXITCODE -ne 0) { throw 'Compilation failed.' }
Get-Item -LiteralPath $exe | Select-Object Name,Length
