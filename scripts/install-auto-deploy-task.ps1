param(
  [switch]$Uninstall,
  [int]$IntervalMinutes = 1
)

$ErrorActionPreference = 'Stop'
$TaskName = 'TuHocBS-AutoDeploy-Render-1Min'
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$RepoRoot = Split-Path -Parent $ScriptDir
$VbsPath = Join-Path $ScriptDir 'run-auto-deploy-hidden.vbs'
$LogPath = Join-Path $RepoRoot '.git\auto-deploy.log'

if ($Uninstall) {
  $existing = Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue
  if ($existing) {
    Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false -ErrorAction SilentlyContinue
    Write-Host "[OK] Da go bo tac vu tu dong deploy: $TaskName"
  } else {
    Write-Host "[INFO] Tac vu $TaskName chua duoc cai dat."
  }
  exit 0
}

if (-not (Test-Path $VbsPath)) {
  throw "Khong tim thay file: $VbsPath"
}

if ($IntervalMinutes -lt 1) {
  $IntervalMinutes = 1
}

$action = New-ScheduledTaskAction -Execute 'wscript.exe' -Argument "`"$VbsPath`"" -WorkingDirectory $RepoRoot
$trigger = New-ScheduledTaskTrigger -Once -At (Get-Date).AddSeconds(5) -RepetitionInterval (New-TimeSpan -Minutes $IntervalMinutes) -RepetitionDuration (New-TimeSpan -Days 3650)
$settings = New-ScheduledTaskSettingsSet `
  -AllowStartIfOnBatteries `
  -DontStopIfGoingOnBatteries `
  -StartWhenAvailable `
  -MultipleInstances IgnoreNew `
  -ExecutionTimeLimit (New-TimeSpan -Hours 2)

Register-ScheduledTask `
  -TaskName $TaskName `
  -Action $action `
  -Trigger $trigger `
  -Settings $settings `
  -Description "Tu dong kiem tra thay doi va day len GitHub/Render moi 1 phut cho Tu hoc BS" `
  -Force | Out-Null

Start-ScheduledTask -TaskName $TaskName

$task = Get-ScheduledTask -TaskName $TaskName
$info = Get-ScheduledTaskInfo -TaskName $TaskName

Write-Host "[OK] Da cai dat & kich hoat tac vu chay ngam moi $IntervalMinutes phut: $TaskName"
Write-Host "     Trang thai   : $($task.State)"
Write-Host "     Chu ky lap   : $($task.Triggers[0].Repetition.Interval)"
Write-Host "     Lan chay tiep: $($info.NextRunTime)"
Write-Host "     File log     : $LogPath"
