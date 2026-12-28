param(
  [switch]$Uninstall
)

$ErrorActionPreference = 'Stop'
$TaskName = 'TuHocBS-VieNeu-TTS-Bridge-247'
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$RepoRoot = Split-Path -Parent $ScriptDir
$VbsPath = Join-Path $ScriptDir 'run-tts-bridge-hidden.vbs'
$LogPath = Join-Path $RepoRoot 'tools\tts-bridge.log'
$StartupDir = [Environment]::GetFolderPath('Startup')
$StartupLnk = Join-Path $StartupDir "$TaskName.lnk"

if ($Uninstall) {
  $existing = Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue
  if ($existing) {
    Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false -ErrorAction SilentlyContinue
  }
  if (Test-Path $StartupLnk) { Remove-Item $StartupLnk -Force }
  Write-Host "[OK] Da go bo tac vu cau noi VieNeu TTS: $TaskName"
  exit 0
}

if (-not (Test-Path $VbsPath)) {
  throw "Khong tim thay file: $VbsPath"
}

$installedViaTask = $false
try {
  $action = New-ScheduledTaskAction -Execute 'wscript.exe' -Argument "`"$VbsPath`"" -WorkingDirectory $RepoRoot
  $trigger = New-ScheduledTaskTrigger -AtLogOn
  $settings = New-ScheduledTaskSettingsSet `
    -AllowStartIfOnBatteries `
    -DontStopIfGoingOnBatteries `
    -StartWhenAvailable `
    -MultipleInstances IgnoreNew `
    -ExecutionTimeLimit (New-TimeSpan -Days 3650) `
    -RestartCount 3 `
    -RestartInterval (New-TimeSpan -Minutes 1)

  Register-ScheduledTask `
    -TaskName $TaskName `
    -Action $action `
    -Trigger $trigger `
    -Settings $settings `
    -Description "Cau noi 11 giong VieNeu Nano Offline 24/7 len Tu hoc BS" `
    -Force | Out-Null

  Start-ScheduledTask -TaskName $TaskName
  $installedViaTask = $true
} catch {
  # Neu Task Scheduler can quyen Admin, tao shortcut trong Startup cua user va chay an ngay
  $ws = New-Object -ComObject WScript.Shell
  $sc = $ws.CreateShortcut($StartupLnk)
  $sc.TargetPath = 'wscript.exe'
  $sc.Arguments = "`"$VbsPath`""
  $sc.WorkingDirectory = $RepoRoot
  $sc.Save()
  Start-Process -FilePath 'wscript.exe' -ArgumentList "`"$VbsPath`"" -WorkingDirectory $RepoRoot
}

if ($installedViaTask) {
  Write-Host "[OK] Da cai dat & bat cau noi VieNeu Nano 24/7 qua Task Scheduler: $TaskName"
} else {
  Write-Host "[OK] Da cai dat tu khoi dong Startup & bat ngam cau noi VieNeu Nano 24/7"
  Write-Host "     Startup: $StartupLnk"
}
Write-Host "     File log: $LogPath"
