@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo ============================================================================
echo   TU DONG RENDER MOI 1 PHUT (CHAY NGAM WINDOWS + THEO DOI TRUC TIEP)
echo ============================================================================
echo   - Dang cai dat/cap nhat tac vu chay ngam moi 1 phut...
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\install-auto-deploy-task.ps1"
echo.
echo   - Dang mo man hinh theo doi truc tiep (co the dong cua so bat ky luc nao,
echo     tac vu chay ngam moi 1 phut van tiep tuc hoat dong).
echo   - De tat han chay ngam: chay tat-tu-dong-deploy-render.bat
echo   - Nhan Ctrl+C de dung theo doi truc tiep.
echo ============================================================================
echo.

node scripts\auto-deploy-watch.js --interval 1 --debounce 15
pause
