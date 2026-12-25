@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ============================================================================
echo   SAO LUU DU LIEU TU HOC BS TU TURSO CLOUD VE MAY
echo ============================================================================
echo.
node scripts\pull-backup-from-turso.js
echo.
pause
