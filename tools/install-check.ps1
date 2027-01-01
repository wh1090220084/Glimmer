$ErrorActionPreference='Stop'
Set-Location "$PSScriptRoot/.."
$version=(Get-Content -Raw src-tauri/tauri.conf.json | ConvertFrom-Json).version
$dir=Join-Path (Resolve-Path .build).Path "install-$([guid]::NewGuid().ToString('N'))"
$key='HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\MorningMentorSmoke'
$link=Join-Path ([Environment]::GetFolderPath('Programs')) 'MorningMentorSmoke.lnk'
if((Test-Path $dir) -or (Test-Path $key) -or (Test-Path $link)){throw 'Test location already in use'}
$compiler=Get-ChildItem .build/nsis -Recurse -Filter makensis.exe | Select-Object -First 1
& $compiler.FullName /V2 /INPUTCHARSET UTF8 /DTEST_INSTALL "/DAPP_VERSION=$version" tools/setup.nsi
if($LASTEXITCODE){throw 'Test installer compilation failed'}
$binary=Join-Path $dir 'Morning-Mentor.exe'
$uninstall=Join-Path $dir 'Uninstall.exe'
try{
  $p=Start-Process -FilePath .build/SmokeSetup.exe -ArgumentList "/S /D=$dir" -WindowStyle Hidden -Wait -PassThru
  if($p.ExitCode -or !(Test-Path $link)){throw 'Installer or shortcut failed'}
  $entry=Get-ItemProperty -LiteralPath $key
  if($entry.InstallLocation -ne $dir -or $entry.DisplayVersion -ne $version){throw 'Install registration mismatch'}
  if((Get-FileHash $binary).Hash -ne (Get-FileHash Morning-Mentor.exe).Hash){throw 'Binary mismatch'}
  ./tools/smoke.ps1 -Binary $binary
}finally{
  if((Test-Path -LiteralPath $uninstall) -and (Get-ItemProperty -LiteralPath $key).InstallLocation -eq $dir){
    $p=Start-Process -FilePath $uninstall -ArgumentList '/S' -WindowStyle Hidden -Wait -PassThru
    if($p.ExitCode){throw 'Uninstall failed'}
  }
}
if((Test-Path $key) -or (Test-Path $link) -or (Test-Path $binary) -or (Test-Path $uninstall)){throw 'Install residue detected'}
Write-Output "Isolated install, restart and uninstall passed: $version"
