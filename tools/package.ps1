$ErrorActionPreference='Stop'
Set-Location "$PSScriptRoot/.."
if(Test-Path .build/cargo/bin/cargo.exe){
  $env:CARGO_HOME="$PWD/.build/cargo"
  $env:RUSTUP_HOME="$PWD/.build/rustup"
  $env:PATH="$env:CARGO_HOME/bin;$env:PATH"
}
node tools/prepare.cjs
if($LASTEXITCODE){exit $LASTEXITCODE}
& ./tools/node_modules/.bin/tauri.cmd build --no-bundle --ci --config "$PWD/tools/release.json"
if($LASTEXITCODE){exit $LASTEXITCODE}
Copy-Item src-tauri/target/release/interview-mentor.exe ./Morning-Mentor.exe -Force
if(!(Test-Path .build/nsis.zip)){
  Invoke-WebRequest 'https://github.com/tauri-apps/binary-releases/releases/download/nsis-3.13/nsis-3.13.zip' -OutFile .build/nsis.zip
}
Expand-Archive -LiteralPath .build/nsis.zip -DestinationPath .build/nsis -Force
$compiler=Get-ChildItem .build/nsis -Recurse -Filter makensis.exe | Select-Object -First 1
& $compiler.FullName /V2 /INPUTCHARSET UTF8 tools/setup.nsi
if($LASTEXITCODE){exit $LASTEXITCODE}
Get-FileHash ./Morning-Mentor-Setup.exe
