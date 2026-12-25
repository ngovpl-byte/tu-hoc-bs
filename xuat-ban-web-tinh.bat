@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo ============================================================================
echo  TU HOC BS - XUAT BAN WEB TINH 24/7 (GITHUB PAGES / CLOUDFLARE PAGES)
echo ============================================================================
echo.

node scripts/export-static.js
if %errorlevel% neq 0 (
  echo Co loi khi xuat ban web tinh.
  pause
  exit /b 1
)

echo.
echo Dang mo thu muc dist-static\ ...
explorer "%~dp0dist-static"
pause
