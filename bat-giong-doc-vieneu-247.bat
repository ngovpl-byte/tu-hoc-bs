@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo ============================================================================
echo  TU HOC BS - BAT CAU NOI 11 GIONG VIENEU NANO OFFLINE 24/7
echo ============================================================================
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "scripts\install-tts-bridge-task.ps1"
echo.
echo Neu muon xem log hoat dong: mo file tools\tts-bridge.log
pause
