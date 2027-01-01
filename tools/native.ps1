$ErrorActionPreference='Stop'
if($args -contains '-Benchmark'){$benchmark=$true}
Set-Location "$PSScriptRoot/.."
if(Test-Path .build/cargo/bin/cargo.exe){
  $env:CARGO_HOME="$PWD/.build/cargo"
  $env:RUSTUP_HOME="$PWD/.build/rustup"
  $env:PATH="$env:CARGO_HOME/bin;$env:PATH"
}
node tools/prepare.cjs
if($LASTEXITCODE){exit $LASTEXITCODE}
cargo test --manifest-path src-tauri/Cargo.toml --quiet
if($LASTEXITCODE){exit $LASTEXITCODE}
if($benchmark){
  cargo test --manifest-path src-tauri/Cargo.toml --quiet bench_search -- --ignored --nocapture
  if($LASTEXITCODE){exit $LASTEXITCODE}
}
cargo build --manifest-path src-tauri/Cargo.toml --quiet
if($LASTEXITCODE){exit $LASTEXITCODE}
Copy-Item src-tauri/target/debug/interview-mentor.exe ./Morning-Mentor.exe -Force
