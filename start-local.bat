@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo ============================================================================
echo  TU HOC BS - KHOI DONG TRANG WEB DAY HOC TREN MAY TINH
echo ============================================================================
echo.

if not exist "node_modules" (
  echo Dang cai dat cac goi phu thuoc lan dau...
  call npm install
)

start "" cmd /c "timeout /t 2 /nobreak >nul && start http://localhost:3000"
node server.js
pause
