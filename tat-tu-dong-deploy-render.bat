@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo ============================================================================
echo   TAT CHE DO TU DONG DEPLOY RENDER MOI 1 PHUT
echo ============================================================================
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\install-auto-deploy-task.ps1" -Uninstall
echo.
pause
