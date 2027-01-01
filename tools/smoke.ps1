param([string]$Binary='Morning-Mentor.exe')
$ErrorActionPreference='Stop'
Set-Location "$PSScriptRoot/.."
foreach($run in 1,2){
  $app=Start-Process -FilePath (Resolve-Path -LiteralPath $Binary).Path -ArgumentList '--smoke-test' -WindowStyle Hidden -PassThru
  try{
    for($i=0;$i -lt 50;$i++){
      Start-Sleep -Milliseconds 200
      $app.Refresh()
      if($app.HasExited){throw "Exited $($app.ExitCode)"}
      if($app.MainWindowTitle -like 'Mentor verified*'){break}
    }
    Write-Output $app.MainWindowTitle
    if($app.MainWindowTitle -notlike 'Mentor verified*' -or ($run -eq 2 -and $app.MainWindowTitle -ne 'Mentor verified reopen')){throw 'Desktop startup check failed'}
  }finally{
    if(!$app.HasExited){
      $null=$app.CloseMainWindow()
      if(!$app.WaitForExit(3000)){$app.Kill()}
    }
  }
}
