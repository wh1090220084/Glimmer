$ErrorActionPreference='Stop'
Set-Location "$PSScriptRoot/.."
if(Test-Path .build/cargo/bin/cargo.exe){
  $env:CARGO_HOME="$PWD/.build/cargo"
  $env:RUSTUP_HOME="$PWD/.build/rustup"
  $env:PATH="$env:CARGO_HOME/bin;$env:PATH"
}
node tools/prepare.cjs
if($LASTEXITCODE){exit $LASTEXITCODE}
$version=(Get-Content -Raw src-tauri/tauri.conf.json | ConvertFrom-Json).version
New-Item -ItemType Directory -Force .build | Out-Null
& ./tools/node_modules/.bin/tauri.cmd build --no-bundle --ci --config "$PWD/tools/release.json"
if($LASTEXITCODE){exit $LASTEXITCODE}
Copy-Item src-tauri/target/release/interview-mentor.exe ./Morning-Mentor.exe -Force
if(!(Test-Path .build/nsis.zip)){
  Invoke-WebRequest 'https://github.com/tauri-apps/binary-releases/releases/download/nsis-3.13/nsis-3.13.zip' -OutFile .build/nsis.zip
}
if((Get-FileHash .build/nsis.zip).Hash -ne 'BA63DFFC4410EE89193E1CB5A41989991BD77C61068DA17E3156D136B7B0B3D8'){throw 'Unexpected NSIS archive checksum'}
Expand-Archive -LiteralPath .build/nsis.zip -DestinationPath .build/nsis -Force
$compiler=Get-ChildItem .build/nsis -Recurse -Filter makensis.exe | Select-Object -First 1
& $compiler.FullName /V2 /INPUTCHARSET UTF8 "/DAPP_VERSION=$version" tools/setup.nsi
if($LASTEXITCODE){exit $LASTEXITCODE}
Get-FileHash ./Morning-Mentor-Setup.exe
